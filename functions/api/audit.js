// Cloudflare Pages Function: GET /api/audit?url=https://example.com
// Same engine as the CLI (SEO + static design signals + site type +
// monetization gate + P0/P1/P2 action plan). SSRF guards live in
// src/fetch-audit.js. Abuse guards here: per-IP rate limit (best-effort,
// per isolate, generous so normal use never trips it) and a 5-minute
// public cache so repeat audits of the same URL do not re-fetch the target.
// Errors carry a machine-readable `code` so the web UI can show a
// plain-language message per failure kind in English or Traditional Chinese.
import { auditUrl, fetchPage, dohResolveCheck } from "../../src/fetch-audit.js";
import { auditRepoWithCache, createRepoResultCache }
  from "../../src/repo-audit.js";
import { parseSharePreview } from "../../src/share-preview.js";
import { compareSites } from "../../src/compare-sites.js";
import { crawlSite } from "../../src/crawl.js";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" };
const RATE_LIMIT = 30; // audits per IP per minute
const hits = new Map();
// Per-isolate repo result cache: fresh 1h (saves shared GitHub
// quota), stale fallback up to 24h when quota runs out.
const repoCache = createRepoResultCache();

const STATUS_BY_CODE = {
  "invalid-url": 400,
  "blocked-url": 400,
  "not-html": 422,
  "timeout": 504,
  "unreachable": 502,
};

function rateLimited(request) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  const windowStart = now - 60_000;
  const list = (hits.get(ip) || []).filter((t) => t > windowStart);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear(); // bound memory on a busy isolate
  return list.length > RATE_LIMIT;
}

export async function onRequestOptions() {
  return new Response(null, { headers: CORS });
}

export async function onRequestGet({ request }) {
  const params = new URL(request.url).searchParams;
  const url = params.get("url");
  const repo = params.get("repo");
  const share = params.get("share");
  const pk = params.get("pk");
  // ?crawl=20 -> representative whole-site sample (hard cap 20 pages so
  // one request stays inside Cloudflare subrequest/time limits).
  const intentParam = params.get("intent");
  const intent = intentParam === "private" || intentParam === "public" ? intentParam : undefined;
  const crawlParam = Number(params.get("crawl"));
  const crawlPages = Number.isFinite(crawlParam) && crawlParam > 1
    ? Math.min(20, Math.floor(crawlParam)) : 0;
  if (!url && !repo && !share) {
    return Response.json(
      { error: "Missing ?url= parameter", code: "invalid-url" },
      { status: 400, headers: CORS },
    );
  }
  if (rateLimited(request)) {
    return Response.json(
      {
        error: "Too many audits from this address. Wait a minute and try again.",
        errorZh: "這個位址檢測太頻繁了，等一分鐘再試。",
        code: "rate-limited",
      },
      { status: 429, headers: { ...CORS, "retry-after": "60" } },
    );
  }
  try {
    let report;
    if (repo) {
      report = await auditRepoWithCache(repo,
        { deep: params.get("deep") === "1", cache: repoCache });
    } else if (share) {
      const page = await fetchPage(share, { resolveCheck: dohResolveCheck });
      report = parseSharePreview(page.html, page.finalUrl);
    } else if (pk) {
      const [a, b] = await Promise.all([auditUrl(url, { resolveCheck: dohResolveCheck, intent }), auditUrl(pk, { resolveCheck: dohResolveCheck, intent })]);
      report = { ...compareSites(a, b), aReport: a, bReport: b };
    } else {
      report = crawlPages
        ? await crawlSite(url, { maxPages: crawlPages, sample: true, concurrency: 5, resolveCheck: dohResolveCheck })
        : await auditUrl(url, { resolveCheck: dohResolveCheck, intent });
    }
    return Response.json(report, {
      // Repo audits cost 5 unauthenticated GitHub API calls (60/hour
      // shared egress limit), so cache those an hour; pages 5 minutes.
      // A stale fallback (quota exhausted) is cached only briefly so
      // a fresh result replaces it once quota returns.
      headers: { ...CORS,
        "cache-control": `public, max-age=${
          repo ? (report.cache?.stale ? 60 : 3600) : 300}` },
    });
  } catch (err) {
    const code = err?.code || "unreachable";
    return Response.json(
      { error: String(err?.message || err), code },
      { status: STATUS_BY_CODE[code] || 422, headers: CORS },
    );
  }
}
