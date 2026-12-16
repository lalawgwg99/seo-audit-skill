// fetch-audit.js — safe fetching for the CLI and the Cloudflare Pages Function.
// SSRF guards: http/https only, no credentials in URL, private/reserved IP
// literals and local hostnames blocked, redirects re-validated per hop,
// timeout + response-size caps. The Node CLI additionally resolves DNS and
// blocks hostnames that resolve to private addresses (see bin/seo-audit.mjs);
// in the Worker, DNS is resolved by the platform fetch, so literal/hostname
// checks are the available layer — documented in docs/architecture.md.

import { analyze } from "./audit-core.js";
import { enrichReport } from "./health.js";

const MAX_REDIRECTS = 5;
const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 12_000;
const UA = "seo-audit-skill/1.0 (+https://github.com/lalawgwg99/seo-audit-skill)";

export function isPrivateIp(ip) {
  if (!ip) return true;
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true; // link-local incl. cloud metadata
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (lower === "::1" || lower === "::") return true;
  if (lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("::ffff:")) return isPrivateIp(lower.slice(7));
  return false;
}

export function validateUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error("Invalid URL"); }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("Only http/https URLs are allowed");
  if (u.username || u.password) throw new Error("URLs with credentials are not allowed");
  const host = u.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Local hostnames are not allowed");
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
    if (isPrivateIp(host)) throw new Error("Private or reserved IP addresses are not allowed");
  }
  return u;
}

async function readCapped(resp, cap = MAX_BYTES) {
  const reader = resp.body?.getReader?.();
  if (!reader) {
    const text = await resp.text();
    return { text: text.slice(0, cap), bytes: new TextEncoder().encode(text).length };
  }
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > cap) { chunks.push(value.slice(0, value.length - (total - cap))); break; }
    chunks.push(value);
  }
  const buf = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.length; }
  return { text: new TextDecoder("utf-8", { fatal: false }).decode(buf), bytes: total };
}

export async function fetchPage(rawUrl, { resolveCheck } = {}) {
  let url = validateUrl(rawUrl);
  let redirectCount = 0;
  const started = Date.now();
  for (;;) {
    if (resolveCheck) await resolveCheck(url.hostname);
    const resp = await fetch(url.toString(), {
      redirect: "manual",
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (resp.status >= 300 && resp.status < 400 && resp.headers.get("location")) {
      redirectCount++;
      if (redirectCount > MAX_REDIRECTS) throw new Error(`Too many redirects (>${MAX_REDIRECTS})`);
      url = validateUrl(new URL(resp.headers.get("location"), url).toString());
      continue;
    }
    const { text, bytes } = await readCapped(resp);
    return {
      html: text, status: resp.status, finalUrl: url.toString(),
      redirectCount, loadMs: Date.now() - started, htmlBytes: bytes,
      contentType: resp.headers.get("content-type") || "",
    };
  }
}

// Distinguish "absent" (404/410) from "could not verify" (403/429/5xx,
// timeout, network error): a WAF blocking our fetcher must not be scored
// as a missing robots.txt/sitemap (Wikipedia's declared sitemap 403s
// this UA; it exists). Returns { text } | { absent: true } | { error }.
async function fetchText(url, resolveCheck) {
  try {
    const u = validateUrl(url);
    if (resolveCheck) await resolveCheck(u.hostname);
    const resp = await fetch(u.toString(), {
      redirect: "follow",
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(8000),
    });
    if (resp.status === 404 || resp.status === 410) return { absent: true };
    if (!resp.ok) return { error: `HTTP ${resp.status}` };
    const { text } = await readCapped(resp, 512_000);
    return { text };
  } catch (err) { return { error: String(err?.name || err) }; }
}

export async function auditUrl(rawUrl, opts = {}) {
  const page = await fetchPage(rawUrl, opts);
  const origin = new URL(page.finalUrl).origin;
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

  const report = analyze(page.html, {
    url: rawUrl, finalUrl: page.finalUrl, status: page.status,
    redirectCount: page.redirectCount, loadMs: page.loadMs, htmlBytes: page.htmlBytes,
    robotsTxt, sitemap, llmsTxt,
  });
  return enrichReport(report, page.html, { cssTexts, scriptTexts });
}
