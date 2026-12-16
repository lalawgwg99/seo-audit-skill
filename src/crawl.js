// crawl.js — whole-site discovery + aggregation, shared by the web
// checker (20-page sample) and the local CLI (true full crawl).
// Discovery: sitemap first (robots.txt declarations + /sitemap.xml,
// one level of sitemap-index recursion), otherwise BFS over same-origin
// links. robots.txt Disallow is honoured, non-content paths are
// skipped, URLs are normalised for dedupe. Every fetch goes through
// fetch-audit.js, so the SSRF guards apply to every hop.

import { fetchPage, fetchText, auditFetchedPage, validateUrl } from "./fetch-audit.js";
import { analyzeSite } from "./site-analysis.js";

const TRACKING_PARAMS = /^(utm_|fbclid$|gclid$|dclid$|msclkid$|mc_cid$|mc_eid$|igshid$|ref$|_ga$)/i;
const NON_HTML_EXT = /\.(pdf|zip|gz|tar|rar|7z|jpg|jpeg|png|gif|webp|svg|ico|mp4|mp3|wav|ogg|webm|css|js|mjs|json|xml|txt|md|csv|xlsx?|docx?|pptx?|woff2?|ttf|eot|dmg|exe|apk)$/i;
const NON_CONTENT_PATH = /\/(login|log-in|signin|sign-in|signup|sign-up|register|cart|checkout|account|my-account|wp-admin|wp-login|admin|logout|search|tag|author)\b/i;

export function normalizeUrl(raw, base) {
  let u;
  try { u = new URL(raw, base); } catch { return null; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  u.hash = "";
  u.hostname = u.hostname.toLowerCase();
  const params = [...u.searchParams.entries()]
    .filter(([k]) => !TRACKING_PARAMS.test(k))
    .sort(([a], [b]) => a.localeCompare(b));
  u.search = params.length
    ? "?" + params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&")
    : "";
  if (u.pathname.length > 1 && u.pathname.endsWith("/")) u.pathname = u.pathname.slice(0, -1);
  return u.toString();
}

export function isCrawlableUrl(raw, origin) {
  const norm = normalizeUrl(raw);
  if (!norm) return false;
  const u = new URL(norm);
  if (origin && u.origin !== origin) return false;
  if (NON_HTML_EXT.test(u.pathname)) return false;
  if (NON_CONTENT_PATH.test(u.pathname)) return false;
  return true;
}

// Collapse a URL path to its template pattern: /blog/my-post ->
// /blog/[slug], /product/12345 -> /product/[id], /2026/12/17/hello ->
// /[date]/[slug]. Single-segment pages keep their name (/about) so
// one-off pages do not merge into a fake template.
export function pathPattern(rawUrl) {
  let pathname;
  try { pathname = new URL(rawUrl).pathname; } catch { return "/"; }
  const segs = pathname.split("/").filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  if (!segs.length) return "/";
  if (segs.length === 1) return `/${segs[0]}`;
  const out = [];
  let i = 0;
  // Leading date segments (2026/12/17 or 2026-12-17) collapse to [date].
  if (/^\d{4}$/.test(segs[0]) && /^\d{1,2}$/.test(segs[1] || "")) {
    out.push("[date]");
    i = /^\d{1,2}$/.test(segs[2] || "") ? 3 : 2;
  } else if (/^\d{4}-\d{1,2}(-\d{1,2})?$/.test(segs[0])) {
    out.push("[date]");
    i = 1;
  }
  for (; i < segs.length; i++) {
    const seg = segs[i];
    if (i === 0) { out.push(seg); continue; }
    if (/^\d+$/.test(seg)) out.push("[id]");
    else if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(seg)) out.push("[id]");
    else out.push("[slug]");
  }
  return "/" + out.join("/");
}

export function extractLinks(html, baseUrl) {
  const out = [];
  for (const m of String(html || "").matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    const href = m[1] ?? m[2] ?? m[3];
    if (!href || href.startsWith("#") || /^(mailto|tel|javascript|data):/i.test(href)) continue;
    const norm = normalizeUrl(href, baseUrl);
    if (norm) out.push(norm);
  }
  return out;
}

export function parseSitemap(xml) {
  const text = String(xml || "");
  const isIndex = /<sitemapindex[\s>]/i.test(text);
  const locs = [...text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)]
    .map((m) => m[1].replace(/&amp;/g, "&"));
  return { isIndex, locs };
}

// robots.txt: collect Disallow rules for our UA and for *, plus Sitemap
// declarations. Specific-UA group wins over * when present (RFC 9309).
export function parseRobots(text, uaToken = "seo-audit-skill") {
  const groups = [];
  let current = null;
  const sitemaps = [];
  for (const rawLine of String(text || "").split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const [fieldRaw, ...rest] = line.split(":");
    const field = fieldRaw.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (field === "sitemap") { sitemaps.push(value); continue; }
    if (field === "user-agent") {
      if (!current || current.rules.length) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
    } else if ((field === "disallow" || field === "allow") && current) {
      current.rules.push({ type: field, path: value });
    }
  }
  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && uaToken.toLowerCase().includes(a)));
  const chosen = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
  const rules = chosen.flatMap((g) => g.rules);
  return { sitemaps, rules };
}

export function robotsAllows(rules, pathname) {
  let best = null;
  for (const rule of rules || []) {
    if (!rule.path) continue;
    const pattern = rule.path.replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*").replace(/\\\$$/, "$");
    let re;
    try { re = new RegExp(`^${pattern}`); } catch { continue; }
    if (re.test(pathname) && (!best || rule.path.length > best.path.length)) best = rule;
  }
  return !best || best.type === "allow";
}

// Pick a representative sample: home page first, then round-robin over
// first-path-segment groups (shallow pages first inside each group) so
// 20 pages are not all blog posts.
export function pickSample(urls, limit, homeUrl) {
  const unique = [...new Set(urls)];
  const home = homeUrl ? normalizeUrl(homeUrl) : null;
  const rest = unique.filter((u) => u !== home);
  const depth = (u) => new URL(u).pathname.split("/").filter(Boolean).length;
  const groups = new Map();
  for (const u of rest) {
    const seg = new URL(u).pathname.split("/").filter(Boolean)[0] || "(root)";
    if (!groups.has(seg)) groups.set(seg, []);
    groups.get(seg).push(u);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => depth(a) - depth(b) || a.localeCompare(b));
  }
  const picked = home ? [home] : [];
  const queues = [...groups.values()];
  // Phase 1 (~65%): spread across sections so no section crowds out.
  const spreadLimit = Math.max(picked.length + 1, Math.ceil(limit * 0.65));
  while (picked.length < Math.min(limit, spreadLimit) && queues.some((q) => q.length)) {
    for (const q of queues) {
      if (picked.length >= Math.min(limit, spreadLimit)) break;
      if (q.length) picked.push(q.shift());
    }
  }
  // Phase 2: fill from the largest sections' deeper pages, so shared
  // templates (e.g. /tools/[slug]) appear more than once and template
  // grouping has something to group.
  const bySize = [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length).map(([, q]) => q);
  while (picked.length < limit && bySize.some((q) => q.length)) {
    for (const q of bySize) {
      if (picked.length >= limit) break;
      if (q.length) picked.push(q.shift());
    }
  }
  return picked;
}

async function mapPool(items, concurrency, delayMs, fn, onProgress) {
  const results = new Array(items.length);
  let next = 0, done = 0, lastStart = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      if (delayMs) {
        const wait = lastStart + delayMs - Date.now();
        lastStart = Date.now() + Math.max(0, wait);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      }
      results[i] = await fn(items[i], i);
      done++;
      onProgress?.(done, items.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

// Aggregate per-page reports into the site-level summary. pages:
// [{ url, report|null, error|null }]. Merged fix plan dedupes the same
// check across pages and counts affected pages; effort counted once
// (fixing a template fixes every page).
export function aggregateReports(pages, meta = {}) {
  const ok = pages.filter((p) => p.report && typeof p.report.score === "number");
  const failed = pages.filter((p) => !p.report || typeof p.report.score !== "number");
  const scores = ok.map((p) => p.report.score);
  const avg = scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : null;
  const worst = [...ok].sort((a, b) => a.report.score - b.report.score).slice(0, 5)
    .map((p) => ({ url: p.url, score: p.report.score, designScore: p.report.design?.score ?? null }));

  const issueMap = new Map();
  const issuePages = new Map(); // check id -> [page urls]
  for (const p of ok) {
    for (const c of p.report.checks || []) {
      if (c.status !== "fail" && c.status !== "warn") continue;
      const cur = issueMap.get(c.id) || {
        id: c.id, title: c.title, severity: c.severity,
        failPages: 0, warnPages: 0, exampleUrl: p.url,
      };
      if (c.status === "fail") cur.failPages++; else cur.warnPages++;
      issueMap.set(c.id, cur);
      if (!issuePages.has(c.id)) issuePages.set(c.id, []);
      issuePages.get(c.id).push(p.url);
    }
    // Design issues also group by template (same layout, same flaw).
    for (const c of p.report.design?.checks || []) {
      if (c.status !== "fail" && c.status !== "warn") continue;
      if (!issueMap.has(c.id)) {
        issueMap.set(c.id, {
          id: c.id, title: c.title, severity: c.severity,
          failPages: 0, warnPages: 0, exampleUrl: p.url, designOnly: true,
        });
      }
      const cur = issueMap.get(c.id);
      if (c.status === "fail") cur.failPages++; else cur.warnPages++;
      if (!issuePages.has(c.id)) issuePages.set(c.id, []);
      issuePages.get(c.id).push(p.url);
    }
  }
  const allIssues = [...issueMap.values()]
    .map((i) => ({ ...i, affectedPages: i.failPages + i.warnPages }))
    .sort((a, b) => b.affectedPages - a.affectedPages || b.failPages - a.failPages);
  const issues = allIssues.filter((i) => !i.designOnly);

  const planMap = new Map();
  for (const p of ok) {
    const tiers = p.report.actionPlan?.tiers || {};
    for (const tier of ["P0", "P1", "P2"]) {
      for (const item of tiers[tier] || []) {
        const key = `${item.source}:${item.id}`;
        const cur = planMap.get(key);
        if (!cur) {
          planMap.set(key, { ...item, affectedPages: 1, exampleUrl: p.url });
        } else {
          cur.affectedPages++;
          // Keep the most urgent tier seen for this issue.
          if (tier < cur.tier) cur.tier = tier;
        }
      }
    }
  }
  const merged = [...planMap.values()];
  const tiers = { P0: [], P1: [], P2: [] };
  for (const item of merged) tiers[item.tier].push(item);
  for (const list of Object.values(tiers)) {
    list.sort((a, b) => b.affectedPages - a.affectedPages);
  }
  const top3 = [...tiers.P0, ...tiers.P1, ...tiers.P2].slice(0, 3);
  // Reassign job ids after dedupe (per-page ids would collide).
  let jobSeq = 0;
  for (const tier of ["P0", "P1", "P2"]) {
    for (const item of tiers[tier]) {
      jobSeq++;
      item.jobId = `J${String(jobSeq).padStart(2, "0")}`;
    }
  }

  // Template / path-pattern groups: pages sharing a URL pattern
  // usually share one template, so one fix repairs every page in the
  // group. Only patterns with 2+ sampled pages count as a template.
  const patternPages = new Map();
  for (const p of ok) {
    const pattern = pathPattern(p.url);
    if (!patternPages.has(pattern)) patternPages.set(pattern, []);
    patternPages.get(pattern).push(p.url);
  }
  const templateGroups = [...patternPages.entries()]
    .filter(([, urls]) => urls.length >= 2)
    .map(([pattern, urls]) => {
      const urlSet = new Set(urls);
      const groupIssues = allIssues
        .map((issue) => ({
          id: issue.id, title: issue.title,
          affectedPages: (issuePages.get(issue.id) || [])
            .filter((u) => urlSet.has(u)).length,
        }))
        .filter((issue) => issue.affectedPages > 0)
        .sort((a, b) => b.affectedPages - a.affectedPages);
      return {
        pattern, pageCount: urls.length, exampleUrl: urls[0],
        issues: groupIssues,
        note: {
          en: `These ${urls.length} sampled pages share one URL pattern — they likely share a template, so fixing the template once can repair all of them.`,
          zh: `這 ${urls.length} 頁抽樣頁面共用同一個網址模式，多半是同一個版型——改版型一處，就能一次修好全部。`,
        },
      };
    })
    .filter((g) => g.issues.length > 0)
    .sort((a, b) => b.pageCount - a.pageCount);

  // Security roll-up: header/sensitive checks come from the home page
  // (probed once); mixed-content and form issues count affected pages.
  const home = ok.find((p) => p.url === meta.homeUrl) || ok[0];
  const secCount = (id) => ok.filter((p) =>
    (p.report.security?.checks || []).some((c) => c.id === id && c.status === "fail")).length;

  return {
    kind: "site-crawl",
    reportVersion: 2,
    startUrl: meta.startUrl || null,
    homeUrl: meta.homeUrl || null,
    discovery: meta.discovery || "sitemap",
    sampled: meta.sampled ?? pages.length,
    totalDiscovered: meta.totalDiscovered ?? pages.length,
    auditedPages: ok.length,
    failedPages: failed.map((p) => ({
      url: p.url,
      error: p.error?.code || (p.report?.blockedByWaf ? "blocked-waf" : "unreachable"),
    })),
    averageScore: avg,
    minScore: scores.length ? Math.min(...scores) : null,
    maxScore: scores.length ? Math.max(...scores) : null,
    worstPages: worst,
    pages: pages.map((p) => ({
      url: p.url,
      score: p.report?.score ?? null,
      designScore: p.report?.design?.score ?? null,
      error: p.report ? null : (p.error?.code || "unreachable"),
    })),
    issues,
    templateGroups,
    siteAnalysis: analyzeSite(pages, { homeUrl: meta.homeUrl }),
    actionPlan: { tiers, top3, totalItems: merged.length },
    security: home?.report?.security ? {
      score: home.report.security.score,
      checks: home.report.security.checks,
      boundary: home.report.security.boundary,
      mixedContentPages: secCount("sec-mixed-content"),
      insecureFormPages: secCount("sec-form-transport"),
      note: {
        en: "Header and sensitive-file checks are site-level (home page, probed once); mixed content and form transport are counted across sampled pages.",
        zh: "標頭與敏感檔案是全站層級（以首頁為準、只查一次）；混合內容與表單傳送逐頁彙總頁數。",
      },
    } : null,
    scope: {
      singlePage: false,
      sampled: meta.sampled ?? pages.length,
      totalDiscovered: meta.totalDiscovered ?? pages.length,
      note: meta.sampledNote || {
        en: `Sampled ${meta.sampled ?? pages.length} of ${meta.totalDiscovered ?? pages.length} discovered pages — representative sample, not every page. Run the local CLI with --crawl for a full crawl.`,
        zh: `抽樣檢測 ${meta.sampled ?? pages.length} 頁（共發現 ${meta.totalDiscovered ?? pages.length} 頁）——是代表性抽樣，不是每一頁。要爬全站請用本機 CLI 的 --crawl。`,
      },
    },
    elapsedMs: meta.elapsedMs ?? null,
  };
}

// crawlSite(startUrl, { maxPages, concurrency, delayMs, resolveCheck,
// onProgress, sample }) — sample=true picks a representative subset
// (web mode); sample=false audits up to maxPages discovered (CLI).
export async function crawlSite(startUrl, opts = {}) {
  const started = Date.now();
  const maxPages = Math.max(1, Math.min(opts.maxPages ?? 20, 2000));
  const concurrency = opts.concurrency ?? 4;
  const delayMs = opts.delayMs ?? 0;
  const start = validateUrl(startUrl);

  // Site context once: robots (rules + sitemap refs).
  const origin = start.origin;
  const robotsRes = await fetchText(`${origin}/robots.txt`, opts.resolveCheck);
  const robotsText = robotsRes.text && !/<html[\s>]/i.test(robotsRes.text.slice(0, 512))
    ? robotsRes.text : "";
  const robots = parseRobots(robotsText);
  const allowed = (u) => {
    try { return robotsAllows(robots.rules, new URL(u).pathname); } catch { return false; }
  };

  // Discovery: sitemap first.
  let discovered = [];
  let discovery = "bfs";
  const sitemapCandidates = [...new Set([
    ...robots.sitemaps, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`,
  ])].slice(0, 4);
  const sitemapPages = [];
  for (const candidate of sitemapCandidates) {
    const res = await fetchText(candidate, opts.resolveCheck);
    if (!res.text || !/<(urlset|sitemapindex)[\s>]/i.test(res.text)) continue;
    const { isIndex, locs } = parseSitemap(res.text);
    if (isIndex) {
      for (const child of locs.slice(0, 10)) {
        const childRes = await fetchText(child, opts.resolveCheck);
        if (childRes.text) sitemapPages.push(...parseSitemap(childRes.text).locs);
        if (sitemapPages.length > 5000) break;
      }
    } else {
      sitemapPages.push(...locs);
    }
    if (sitemapPages.length) break;
  }
  const homeUrl = normalizeUrl(`${origin}/`) || `${origin}/`;
  if (sitemapPages.length) {
    discovery = "sitemap";
    discovered = [...new Set(sitemapPages
      .map((u) => normalizeUrl(u))
      .filter((u) => u && isCrawlableUrl(u, origin) && allowed(u)))];
    if (!discovered.includes(homeUrl)) discovered.unshift(homeUrl);
  }

  const siteContext = {
    robotsTxt: robotsText
      ? { found: true, text: robotsText, hasSitemapRef: robots.sitemaps.length > 0 }
      : { found: false, text: "" },
    sitemap: sitemapPages.length ? { found: true, url: sitemapCandidates[0] } : { found: false },
    llmsTxt: { found: false },
  };

  // Audit one URL lean (no per-page CSS/JS/robots/sitemap re-fetch —
  // keeps the web mode inside Cloudflare subrequest limits). The home
  // page gets the full treatment incl. security probes, once.
  async function auditOne(url, { full = false } = {}) {
    try {
      const page = await fetchPage(url, opts);
      const report = await auditFetchedPage(page, {
        ...opts,
        rawUrl: url,
        lean: !full,
        siteContext,
        securityProbe: full,
      });
      return { url, report, html: page.html, finalUrl: page.finalUrl };
    } catch (err) {
      return { url, report: null, error: err, html: "" };
    }
  }

  let pageResults;
  let totalDiscovered;
  if (discovery === "sitemap") {
    totalDiscovered = discovered.length;
    const targets = opts.sample
      ? pickSample(discovered, maxPages, homeUrl)
      : discovered.slice(0, maxPages);
    pageResults = await mapPool(targets, concurrency, delayMs,
      (url) => auditOne(url, { full: url === homeUrl }), opts.onProgress);
  } else {
    // BFS: fetch + audit level by level, following same-origin links.
    const seen = new Set([normalizeUrl(start.toString()) || homeUrl]);
    let queue = [normalizeUrl(start.toString()) || homeUrl];
    pageResults = [];
    while (queue.length && pageResults.length < maxPages) {
      const batch = queue.splice(0, maxPages - pageResults.length);
      const results = await mapPool(batch, concurrency, delayMs,
        (url) => auditOne(url, { full: pageResults.length === 0 && url === batch[0] }),
        (done) => opts.onProgress?.(pageResults.length + done, Math.min(maxPages, seen.size)));
      for (const r of results) {
        pageResults.push(r);
        for (const link of extractLinks(r.html, r.finalUrl || r.url)) {
          if (seen.has(link) || !isCrawlableUrl(link, origin) || !allowed(link)) continue;
          seen.add(link);
          queue.push(link);
        }
      }
    }
    totalDiscovered = seen.size;
  }

  const sampledNote = !opts.sample && totalDiscovered <= maxPages
    ? {
        en: `Full crawl: audited ${pageResults.length} of ${totalDiscovered} discovered pages (sitemap/BFS discovery, robots.txt honoured).`,
        zh: `全站爬取：檢測 ${pageResults.length} 頁（共發現 ${totalDiscovered} 頁，sitemap／連結探索、遵守 robots.txt）。`,
      }
    : undefined;

  return aggregateReports(pageResults, {
    startUrl: start.toString(),
    homeUrl,
    discovery,
    sampled: pageResults.length,
    totalDiscovered,
    elapsedMs: Date.now() - started,
    sampledNote,
  });
}
