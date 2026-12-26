// fetch-audit.js — safe fetching for the CLI and the Cloudflare Pages Function.
// SSRF guards: http/https only, no credentials in URL, private/reserved IP
// literals and local hostnames blocked, redirects re-validated per hop,
// timeout + response-size caps. The Node CLI additionally resolves DNS and
// blocks hostnames that resolve to private addresses (see bin/seo-audit.mjs);
// in the Worker, DNS is resolved by the platform fetch, so literal/hostname
// checks are the available layer — documented in docs/architecture.md.

import { analyze } from "./audit-core.js";
import { enrichReport } from "./health.js";
import { SENSITIVE_PATHS, sensitiveSignature } from "./security.js";

const MAX_REDIRECTS = 5;
const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 12_000;
const UA = "seo-audit-skill/1.0 (+https://github.com/lalawgwg99/seo-audit-skill)";

// Coded errors so the web UI can show a plain-language message per failure
// kind (invalid / blocked / timeout / unreachable / not-html) in both
// languages instead of a raw English exception.
export class AuditError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

// opts.dnsResolved: the address came from resolving a public hostname.
// 198.18.0.0/15 is benchmarking space, but fake-IP proxies (Clash &
// friends) also map every public hostname into it — blocking DNS
// results there breaks the CLI for those users, while a literal
// 198.18.x URL is still refused.
export function isPrivateIp(ip, opts = {}) {
  if (!ip) return true;
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true; // link-local incl. cloud metadata
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 192 && b === 0) return true; // 192.0.0.0/24 protocol assignments
    if (a === 192 && b === 88) return true; // 6to4 relay (deprecated)
    if (a === 198 && (b === 18 || b === 19)) return !opts.dnsResolved; // 198.18.0.0/15 benchmarking / fake-IP
    const c = Number(v4[3]);
    if ((a === 192 && b === 0 && c === 2) || (a === 198 && b === 51 && c === 100) ||
        (a === 203 && b === 0 && c === 113)) return true; // TEST-NET docs ranges
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (lower === "::1" || lower === "::") return true;
  // First hextet decides the reserved ranges; fe80::/10 is fe80-febf,
  // not just fe80: (fe81::1 used to slip through).
  const first = lower.startsWith("::") ? 0 : parseInt(lower.split(":")[0], 16);
  if (Number.isFinite(first)) {
    if (first >= 0xfe80 && first <= 0xfebf) return true; // link-local fe80::/10
    if (first >= 0xfc00 && first <= 0xfdff) return true; // unique-local fc00::/7
    if (first >= 0xfec0 && first <= 0xfeff) return true; // site-local fec0::/10 (deprecated)
    if (first >= 0xff00) return true; // multicast ff00::/8
    if (first === 0x2001 && lower.split(":")[1] === "db8") return true; // documentation
    if (first === 0x0100) return true; // discard-only 100::/64
  }
  if (lower.startsWith("::ffff:")) {
    const rest = lower.slice(7);
    if (rest.includes(".")) return isPrivateIp(rest);
    // Hex form, e.g. ::ffff:7f00:1 == 127.0.0.1 (URL parsers normalise to this)
    const parts = rest.split(":");
    if (parts.length === 2) {
      const hi = parseInt(parts[0], 16), lo = parseInt(parts[1], 16);
      if (Number.isFinite(hi) && Number.isFinite(lo)) {
        return isPrivateIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
      }
    }
    return true;
  }
  if (lower.startsWith("64:ff9b:")) {
    // NAT64 embeds an IPv4 address in the last 32 bits; judge that.
    const parts = lower.split(":").filter(Boolean);
    const tail = parts.slice(-2);
    if (tail.length === 2 && tail.every((x) => /^[0-9a-f]{1,4}$/.test(x))) {
      const hi = parseInt(tail[0], 16), lo = parseInt(tail[1], 16);
      return isPrivateIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return true;
  }
  return false;
}

export function validateUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new AuditError("invalid-url", "Invalid URL"); }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new AuditError("blocked-url", "Only http/https URLs are allowed");
  if (u.username || u.password) throw new AuditError("blocked-url", "URLs with credentials are not allowed");
  const host = u.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")
      || host.endsWith(".example") || host.endsWith(".test") || host.endsWith(".invalid")) {
    throw new AuditError("blocked-url", "Local hostnames are not allowed");
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
    if (isPrivateIp(host)) throw new AuditError("blocked-url", "Private or reserved IP addresses are not allowed");
  }
  return u;
}

export async function readCapped(resp, cap = MAX_BYTES) {
  const reader = resp.body?.getReader?.();
  if (!reader) {
    // No stream reader (non-standard fetch): never slurp an unbounded
    // body just to slice it. Async-iterable bodies stream chunk by
    // chunk; otherwise a declared length far over the cap is refused
    // unread, and only small/undeclared bodies fall back to text().
    if (resp.body && typeof resp.body[Symbol.asyncIterator] === "function") {
      const chunks = [];
      let total = 0;
      for await (const value of resp.body) {
        const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
        total += chunk.length;
        if (total > cap) { chunks.push(chunk.slice(0, chunk.length - (total - cap))); break; }
        chunks.push(chunk);
      }
      const buf = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
      let off = 0;
      for (const c of chunks) { buf.set(c, off); off += c.length; }
      return { text: new TextDecoder("utf-8", { fatal: false }).decode(buf), bytes: total };
    }
    const declared = Number(resp.headers?.get?.("content-length")) || 0;
    if (declared > cap) return { text: "", bytes: declared, truncated: true };
    const text = await resp.text();
    return { text: text.slice(0, cap), bytes: new TextEncoder().encode(text).length };
  }
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > cap) {
      chunks.push(value.slice(0, value.length - (total - cap)));
      // Stop the download, not just our reading: without cancel() the
      // platform may keep pulling a multi-GB body in the background.
      try { await reader.cancel(); } catch { /* already closed */ }
      break;
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.length; }
  return { text: new TextDecoder("utf-8", { fatal: false }).decode(buf), bytes: total };
}

// Worker-side DNS guard: the CLI resolves via node:dns, but a Worker
// cannot — so resolve over DNS-over-HTTPS and refuse hostnames whose
// A/AAAA answers point at private/reserved space. This runs before
// every fetch (redirect hops included, via the resolveCheck plumbing).
// Honest limits: DoH answers can differ from the platform fetch's own
// resolution (rebinding TOCTOU remains possible), and a DoH outage
// fails open rather than breaking every audit — literal/hostname
// checks above stay the hard layer. Results cached per isolate.
const dohCache = new Map();
export async function dohResolveCheck(hostname) {
  const host = String(hostname || "").toLowerCase();
  if (!host || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return;
  if (dohCache.has(host)) {
    if (dohCache.get(host)) throw new AuditError("blocked-url", "Hostname resolves to a private or reserved address");
    return;
  }
  let blocked = false;
  try {
    const answers = await Promise.all(["A", "AAAA"].map(async (type) => {
      const resp = await fetch(
        `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`,
        { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(4000) });
      if (!resp.ok) return [];
      const data = await resp.json();
      return (data.Answer || []).filter((a) => a.type === 1 || a.type === 28).map((a) => a.data);
    }));
    blocked = answers.flat().some((ip) => isPrivateIp(ip, { dnsResolved: true }));
  } catch { blocked = false; /* DoH unreachable: fail open, see above */ }
  if (dohCache.size > 500) dohCache.clear();
  dohCache.set(host, blocked);
  if (blocked) throw new AuditError("blocked-url", "Hostname resolves to a private or reserved address");
}

export async function fetchPage(rawUrl, { resolveCheck } = {}) {
  let url = validateUrl(rawUrl);
  let redirectCount = 0;
  const started = Date.now();
  for (;;) {
    if (resolveCheck) await resolveCheck(url.hostname);
    let resp;
    try {
      resp = await fetch(url.toString(), {
        redirect: "manual",
        headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      if (err?.name === "TimeoutError" || err?.name === "AbortError") {
        throw new AuditError("timeout", `Timed out after ${TIMEOUT_MS / 1000}s fetching the page`);
      }
      throw new AuditError("unreachable", "Could not reach that site (DNS or connection failed)");
    }
    if (resp.status >= 300 && resp.status < 400 && resp.headers.get("location")) {
      redirectCount++;
      if (redirectCount > MAX_REDIRECTS) throw new AuditError("unreachable", `Too many redirects (>${MAX_REDIRECTS})`);
      url = validateUrl(new URL(resp.headers.get("location"), url).toString());
      continue;
    }
    const { text, bytes } = await readCapped(resp);
    const headers = {};
    resp.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
    const setCookie = resp.headers.getSetCookie?.();
    if (setCookie?.length) headers["set-cookie"] = setCookie;
    return {
      html: text, status: resp.status, finalUrl: url.toString(),
      redirectCount, loadMs: Date.now() - started, htmlBytes: bytes,
      contentType: resp.headers.get("content-type") || "",
      headers,
    };
  }
}

// Distinguish "absent" (404/410) from "could not verify" (403/429/5xx,
// timeout, network error): a WAF blocking our fetcher must not be scored
// as a missing robots.txt/sitemap (Wikipedia's declared sitemap 403s
// this UA; it exists). Returns { text } | { absent: true } | { error }.
export async function fetchText(url, resolveCheck) {
  try {
    let u = validateUrl(url);
    let resp;
    for (let hop = 0; ; hop++) {
      if (resolveCheck) await resolveCheck(u.hostname);
      resp = await fetch(u.toString(), {
        redirect: "manual",
        headers: { "user-agent": UA },
        signal: AbortSignal.timeout(8000),
      });
      const loc = resp.headers.get("location");
      if (resp.status < 300 || resp.status >= 400 || !loc) break;
      if (hop >= MAX_REDIRECTS) return { error: "too many redirects" };
      u = validateUrl(new URL(loc, u).toString()); // re-validate every hop
    }
    if (resp.status === 404 || resp.status === 410) return { absent: true };
    if (!resp.ok) return { error: `HTTP ${resp.status}` };
    const { text } = await readCapped(resp, 512_000);
    return { text };
  } catch (err) {
    if (err?.code === "blocked-url") throw err; // SSRF guard, not "unverifiable"
    return { error: String(err?.name || err) };
  }
}

// --- Favicon file probe (v1.19.1) ---
// Browsers and Bing read /favicon.ico directly, iOS reads
// apple-touch-icon, Android/install reads manifest icons — declaring
// an SVG alone leaves those showing a default or stale icon. Missing
// files must be distinguished from SPA fallbacks (200 + index.html is
// NOT an icon) and from unverifiable (403/429/5xx/timeout -> null,
// never scored as missing). Existence + signature only.
async function fetchIconFile(url, resolveCheck) {
  try {
    let u = validateUrl(url);
    let resp;
    for (let hop = 0; ; hop++) {
      if (resolveCheck) await resolveCheck(u.hostname);
      resp = await fetch(u.toString(), {
        redirect: "manual",
        headers: { "user-agent": UA, accept: "image/*,*/*;q=0.8" },
        signal: AbortSignal.timeout(8000),
      });
      const loc = resp.headers.get("location");
      if (resp.status < 300 || resp.status >= 400 || !loc) break;
      if (hop >= MAX_REDIRECTS) return null;
      u = validateUrl(new URL(loc, u).toString());
    }
    if (resp.status === 404 || resp.status === 410) return false;
    if (!resp.ok) return null; // WAF/rate-limit: unverifiable
    const ct = (resp.headers.get("content-type") || "").toLowerCase();
    if (ct.startsWith("text/html")) return false; // SPA fallback page
    // Read only the head bytes for the magic signature.
    let head = new Uint8Array(0);
    const reader = resp.body?.getReader?.();
    if (reader) {
      const { value } = await reader.read();
      head = value ? value.slice(0, 512) : head;
      try { await reader.cancel(); } catch { /* done */ }
    } else {
      const buf = new Uint8Array(await resp.arrayBuffer());
      head = buf.slice(0, 512);
    }
    if (head.length === 0) return false;
    const isIco = head[0] === 0x00 && head[1] === 0x00 && (head[2] === 0x01 || head[2] === 0x02) && head[3] === 0x00;
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8;
    const isGif = head[0] === 0x47 && head[1] === 0x49 && head[2] === 0x46;
    const isWebp = head.length > 12 && head[0] === 0x52 && head[1] === 0x49 && head[8] === 0x57 && head[9] === 0x45;
    const headText = new TextDecoder("utf-8", { fatal: false }).decode(head).trimStart().toLowerCase();
    const isSvg = headText.startsWith("<svg") || (headText.startsWith("<?xml") && headText.includes("<svg"));
    if (isIco || isPng || isJpeg || isGif || isWebp || isSvg) return true;
    // Unknown bytes: trust an image content-type, distrust the rest
    // (a JSON/text error body with HTTP 200 is not an icon).
    return ct.startsWith("image/") ? true : false;
  } catch (err) {
    if (err?.code === "blocked-url") return null; // SSRF guard refused: unverifiable, not missing
    return null;
  }
}

function declaredHref(html, relName) {
  const tags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const rel = (tag.match(/rel\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+))/i) || []).slice(1).find(Boolean) || "";
    if (rel.toLowerCase().split(/\s+/).includes(relName)) {
      return (tag.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+))/i) || []).slice(1).find(Boolean) || null;
    }
  }
  return null;
}

// probeFaviconFiles(origin, html, finalUrl, resolveCheck) ->
// { ico: true|false|null, appleTouch: true|false|null,
//   manifest: { found, sizes[] } | null }
export async function probeFaviconFiles(origin, html, finalUrl, resolveCheck) {
  const appleHref = declaredHref(html, "apple-touch-icon");
  const manifestHref = declaredHref(html, "manifest");
  const resolve = (href, fallback) => {
    try { return new URL(href || fallback, finalUrl).toString(); }
    catch { return fallback; }
  };
  const [ico, appleTouch, manifest] = await Promise.all([
    fetchIconFile(`${origin}/favicon.ico`, resolveCheck),
    fetchIconFile(resolve(appleHref, `${origin}/apple-touch-icon.png`), resolveCheck),
    (async () => {
      if (!manifestHref) return { found: false, sizes: [] };
      const res = await fetchText(resolve(manifestHref, `${origin}/site.webmanifest`), resolveCheck)
        .catch(() => ({ error: "blocked" }));
      if (res.error) return null; // unverifiable
      if (res.absent || !res.text || /<html[\s>]/i.test(res.text.slice(0, 256))) {
        return { found: false, sizes: [] };
      }
      try {
        const data = JSON.parse(res.text);
        const sizes = (Array.isArray(data.icons) ? data.icons : [])
          .flatMap((icon) => String(icon?.sizes || "").split(/\s+/))
          .map((s) => parseInt(s, 10))
          .filter((n) => Number.isFinite(n) && n > 0);
        return { found: true, sizes };
      } catch {
        return { found: true, sizes: [] }; // declared but invalid JSON
      }
    })(),
  ]);
  return { ico, appleTouch, manifest };
}

// probeOgImage(html, finalUrl, resolveCheck) -> true|false|null
// LINE/Facebook share cards die silently when og:image 404s or returns
// an HTML fallback. Existence + image signature only (fetchIconFile);
// null = unverifiable / no og:image, never scored as missing.
export async function probeOgImage(html, finalUrl, resolveCheck) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  let content = null;
  for (const tag of tags) {
    const prop = (tag.match(/property\s*=\s*(?:"([^"]*)"|'([^']*)')/i) || []).slice(1).find(Boolean);
    if (prop && prop.toLowerCase() === "og:image") {
      content = (tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i) || []).slice(1).find(Boolean) || null;
      break;
    }
  }
  if (!content) return null;
  let u;
  try { u = new URL(content, finalUrl); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  return fetchIconFile(u.toString(), resolveCheck);
}

// Probe well-known sensitive paths once per site: existence + content
// signature only, content itself is never returned. SPA fallbacks that
// answer 200 + index.html for every path do not match any signature.
async function probeSensitivePaths(origin, resolveCheck) {
  const results = [];
  for (const { path, kind } of SENSITIVE_PATHS) {
    try {
      const u = validateUrl(origin + path);
      if (resolveCheck) await resolveCheck(u.hostname);
      const resp = await fetch(u.toString(), {
        redirect: "manual",
        headers: { "user-agent": UA },
        signal: AbortSignal.timeout(8000),
      });
      if (resp.status !== 200) { results.push({ path, status: resp.status, exposed: false }); continue; }
      const { text } = await readCapped(resp, 65536);
      results.push({
        path, status: resp.status,
        exposed: sensitiveSignature(kind, text, resp.headers.get("content-type") || ""),
      });
    } catch {
      results.push({ path, status: 0, exposed: false });
    }
  }
  return results;
}

async function probeHttpsRedirect(finalUrl, resolveCheck) {
  try {
    const u = new URL(finalUrl);
    if (u.protocol !== "https:") return null;
    const httpUrl = validateUrl(`http://${u.host}/`);
    if (resolveCheck) await resolveCheck(httpUrl.hostname);
    const resp = await fetch(httpUrl.toString(), {
      redirect: "manual",
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(8000),
    });
    const loc = resp.headers.get("location") || "";
    return resp.status >= 300 && resp.status < 400 && /^https:/i.test(new URL(loc, httpUrl).toString());
  } catch { return null; }
}

export async function auditUrl(rawUrl, opts = {}) {
  const page = await fetchPage(rawUrl, opts);
  return auditFetchedPage(page, { ...opts, rawUrl });
}

// auditFetchedPage(page, opts): opts.lean skips per-page CSS/JS/llms and
// reuses opts.siteContext { robotsTxt, sitemap, llmsTxt } (crawl mode —
// keeps web sampling inside Cloudflare subrequest limits).
// opts.securityProbe (default true unless lean) probes sensitive paths
// + the http->https redirect once.
export async function auditFetchedPage(page, opts = {}) {
  const rawUrl = opts.rawUrl || page.finalUrl;
  // A PDF/image/download URL is not a web page: say so plainly instead of
  // scoring binary bytes as a broken page. Trust the body over a wrong
  // content-type header when the body clearly is HTML.
  const ct = (page.contentType || "").toLowerCase();
  const bodyIsHtml = /<!doctype html|<html[\s>]/i.test(page.html.slice(0, 1024));
  if (!bodyIsHtml && /^(application\/(pdf|zip|octet-stream|msword|vnd\.)|image\/|video\/|audio\/|font\/)/.test(ct)) {
    throw new AuditError("not-html", `That URL is a ${ct.split(";")[0]} file, not a web page`);
  }
  if (!page.html.trim()) {
    throw new AuditError("unreachable", "That URL returned an empty response");
  }
  const origin = new URL(page.finalUrl).origin;
  if (opts.lean && opts.siteContext) {
    // Favicon files are site-level: probe once, reuse for every page.
    if (!opts.siteContext.faviconFiles) {
      opts.siteContext.faviconFiles = await probeFaviconFiles(
        origin, page.html, page.finalUrl, opts.resolveCheck);
    }
    const report = analyze(page.html, {
      url: rawUrl, finalUrl: page.finalUrl, status: page.status,
      redirectCount: page.redirectCount, loadMs: page.loadMs, htmlBytes: page.htmlBytes,
      robotsTxt: opts.siteContext.robotsTxt, sitemap: opts.siteContext.sitemap,
      llmsTxt: opts.siteContext.llmsTxt || { found: false },
      faviconFiles: opts.siteContext.faviconFiles,
      intent: opts.intent, headers: page.headers || {},
    });
    // Shared stylesheet cache: lean pages reuse CSS fetched once per
    // distinct same-origin sheet, so design signals are not penalised
    // for CSS the crawler chose not to re-fetch (strict self-audit
    // 2026-12-17: subpages scored design 83 in crawl vs 100 single).
    const cssCache = opts.siteContext.cssCache || (opts.siteContext.cssCache = new Map());
    const cssTexts = [];
    const sheetHrefs = [...page.html.matchAll(/<link\b[^>]*rel\s*=\s*["'][^"']*stylesheet[^"']*["'][^>]*>/gi)]
      .map((m) => (m[0].match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i) || []).slice(1).find(Boolean))
      .filter(Boolean).slice(0, 6);
    for (const href of sheetHrefs) {
      if (cssTexts.length >= 3) break;
      let sheetUrl;
      try { sheetUrl = new URL(href, page.finalUrl); } catch { continue; }
      if (sheetUrl.origin !== origin) continue;
      const key = sheetUrl.toString();
      if (!cssCache.has(key)) {
        if (cssCache.size >= 6) continue;
        const res = await fetchText(key, opts.resolveCheck);
        cssCache.set(key, res.text && !/<html[\s>]/i.test(res.text.slice(0, 256))
          ? res.text.slice(0, 256_000) : "");
      }
      if (cssCache.get(key)) cssTexts.push(cssCache.get(key));
    }
    return enrichReport(report, page.html, {
      cssTexts,
      headers: page.headers || {}, securityProbe: false,
      robotsTxt: opts.siteContext.robotsTxt?.text ?? null,
      llmsTxt: opts.siteContext.llmsTxt || { found: false },
    });
  }
  const robotsRes = await fetchText(`${origin}/robots.txt`, opts.resolveCheck);
  // SPA fallbacks answer /robots.txt with index.html and HTTP 200; that
  // is not a robots.txt.
  const robotsIsHtml = robotsRes.text && /<html[\s>]/i.test(robotsRes.text.slice(0, 512));
  const robotsTxt = robotsRes.error
    ? null // unverifiable -> unknown, excluded from scoring
    : (robotsRes.absent || robotsIsHtml)
      ? { found: false, text: "" }
      : { found: true, text: robotsRes.text, hasSitemapRef: /^\s*sitemap\s*:/im.test(robotsRes.text) };
  const robotsText = robotsTxt?.found ? robotsTxt.text : null;

  let sitemap = { found: false };
  let sitemapUnverifiable = false;
  const declared = robotsText?.match(/^\s*sitemap\s*:\s*(\S+)/im)?.[1];
  for (const candidate of [declared, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`].filter(Boolean)) {
    const res = await fetchText(candidate, opts.resolveCheck);
    if (res.text && /<(urlset|sitemapindex)[\s>]/i.test(res.text)) { sitemap = { found: true, url: candidate }; break; }
    if (res.error) sitemapUnverifiable = true;
  }
  if (!sitemap.found && sitemapUnverifiable) sitemap = null; // unknown

  const llmsRes = await fetchText(`${origin}/llms.txt`, opts.resolveCheck);
  const llmsTxt = llmsRes.text && !/<html/i.test(llmsRes.text.slice(0, 200))
    ? { found: true, linkCount: (llmsRes.text.match(/https?:\/\//g) || []).length }
    : { found: false };

  // Same-origin stylesheets feed the static design signals (font sizes,
  // touch-target declarations, fixed widths, contrast pairs). Capped at
  // 3 files / 256 KB each, same SSRF validation as every other fetch.
  // Cross-origin CSS is skipped: static signals say "unknown" instead of
  // guessing, and the deep-render CLI measures the real layout anyway.
  const cssTexts = [];
  const sheetHrefs = [...page.html.matchAll(/<link\b[^>]*rel\s*=\s*["'][^"']*stylesheet[^"']*["'][^>]*>/gi)]
    .map((m) => (m[0].match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i) || []).slice(1).find(Boolean))
    .filter(Boolean)
    .slice(0, 6);
  for (const href of sheetHrefs) {
    if (cssTexts.length >= 3) break;
    let sheetUrl;
    try { sheetUrl = new URL(href, page.finalUrl); } catch { continue; }
    if (sheetUrl.origin !== origin) continue;
    const res = await fetchText(sheetUrl.toString(), opts.resolveCheck);
    if (res.text && !/<html[\s>]/i.test(res.text.slice(0, 256))) {
      cssTexts.push(res.text.slice(0, 256_000));
    }
  }

  // Same-origin script files feed tracking detection: many sites inject
  // GA4/GTM/AdSense from their own JS bundle, invisible in the HTML.
  // Capped at 4 files / 256 KB each, same SSRF validation; cross-origin
  // scripts are never fetched (known loader domains in the HTML tag are
  // matched by detectTracking instead). Cloudflare's own /cdn-cgi/
  // helpers are deprioritised so they cannot crowd out the site bundle.
  const scriptTexts = [];
  const scriptSrcs = [...page.html.matchAll(/<script\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)]
    .map((m) => m[1] ?? m[2] ?? m[3])
    .filter(Boolean)
    .sort((a, b) => Number(a.includes("/cdn-cgi/")) - Number(b.includes("/cdn-cgi/")))
    .slice(0, 8);
  for (const src of scriptSrcs) {
    if (scriptTexts.length >= 4) break;
    let scriptUrl;
    try { scriptUrl = new URL(src, page.finalUrl); } catch { continue; }
    if (scriptUrl.origin !== origin) continue;
    const res = await fetchText(scriptUrl.toString(), opts.resolveCheck);
    if (res.text && !/<html[\s>]/i.test(res.text.slice(0, 256))) {
      scriptTexts.push({ url: scriptUrl.toString(), text: res.text.slice(0, 256_000) });
    }
  }

  const [faviconFiles, ogImageProbe] = await Promise.all([
    probeFaviconFiles(origin, page.html, page.finalUrl, opts.resolveCheck),
    probeOgImage(page.html, page.finalUrl, opts.resolveCheck),
  ]);
  const report = analyze(page.html, {
    url: rawUrl, finalUrl: page.finalUrl, status: page.status,
    redirectCount: page.redirectCount, loadMs: page.loadMs, htmlBytes: page.htmlBytes,
    robotsTxt, sitemap, llmsTxt, faviconFiles, ogImageProbe,
    intent: opts.intent, headers: page.headers || {},
  });
  const doProbe = opts.securityProbe !== false;
  const [sensitive, httpsRedirect] = doProbe
    ? await Promise.all([
        probeSensitivePaths(origin, opts.resolveCheck),
        probeHttpsRedirect(page.finalUrl, opts.resolveCheck),
      ])
    : [null, null];
  return enrichReport(report, page.html, {
    cssTexts, scriptTexts, headers: page.headers || {}, sensitive, httpsRedirect,
    robotsTxt: robotsText, llmsTxt,
  });
}
