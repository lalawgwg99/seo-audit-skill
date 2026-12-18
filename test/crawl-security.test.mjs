import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  normalizeUrl, isCrawlableUrl, extractLinks, parseSitemap,
  parseRobots, robotsAllows, pickSample, aggregateReports,
} from "../src/crawl.js";
import {
  securityChecks, securityScore, sensitiveSignature, oldLibraryFindings,
  looksLikeDirectoryListing, SECURITY_BOUNDARY,
} from "../src/security.js";
import { buildActionPlan } from "../src/priority.js";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("crawl: URL normalisation strips fragment + tracking params, dedupes", () => {
  assert.equal(
    normalizeUrl("https://EXAMPLE.com/a/?utm_source=x&b=2&a=1#frag"),
    "https://example.com/a?a=1&b=2",
  );
  assert.equal(normalizeUrl("mailto:a@b.c"), null);
  assert.equal(normalizeUrl("/p", "https://example.com/x"), "https://example.com/p");
});

test("crawl: non-content and non-HTML URLs are skipped, same-origin only", () => {
  const origin = "https://example.com";
  assert.equal(isCrawlableUrl("https://example.com/about", origin), true);
  assert.equal(isCrawlableUrl("https://example.com/file.pdf", origin), false);
  assert.equal(isCrawlableUrl("https://example.com/login", origin), false);
  assert.equal(isCrawlableUrl("https://example.com/cart/checkout", origin), false);
  assert.equal(isCrawlableUrl("https://other.com/about", origin), false);
});

test("crawl: link extraction resolves relative, skips anchors/mailto", () => {
  const links = extractLinks(
    `<a href="/a">a</a><a href="#x">x</a><a href="mailto:a@b.c">m</a><a href="https://example.com/b?utm_medium=z">b</a>`,
    "https://example.com/",
  );
  assert.deepEqual(links, ["https://example.com/a", "https://example.com/b"]);
});

test("crawl: sitemap + sitemap-index parsing", () => {
  const urlset = parseSitemap(`<urlset><url><loc>https://e.com/a</loc></url><url><loc>https://e.com/b?x=1&amp;y=2</loc></url></urlset>`);
  assert.equal(urlset.isIndex, false);
  assert.deepEqual(urlset.locs, ["https://e.com/a", "https://e.com/b?x=1&y=2"]);
  const index = parseSitemap(`<sitemapindex><sitemap><loc>https://e.com/s1.xml</loc></sitemap></sitemapindex>`);
  assert.equal(index.isIndex, true);
  assert.deepEqual(index.locs, ["https://e.com/s1.xml"]);
});

test("crawl: robots.txt Disallow honoured, Allow wins on longer match, sitemaps collected", () => {
  const robots = parseRobots([
    "User-agent: *",
    "Disallow: /private/",
    "Allow: /private/public",
    "Sitemap: https://example.com/sitemap.xml",
  ].join("\n"));
  assert.deepEqual(robots.sitemaps, ["https://example.com/sitemap.xml"]);
  assert.equal(robotsAllows(robots.rules, "/private/page"), false);
  assert.equal(robotsAllows(robots.rules, "/private/public"), true);
  assert.equal(robotsAllows(robots.rules, "/about"), true);
});

test("crawl: sample picks home first and spreads across sections", () => {
  const urls = ["https://e.com/",
    ...Array.from({ length: 30 }, (_, i) => `https://e.com/blog/post-${i}`),
    "https://e.com/tools/a", "https://e.com/tools/b", "https://e.com/about"];
  const sample = pickSample(urls, 6, "https://e.com/");
  assert.equal(sample[0], "https://e.com/");
  assert.equal(sample.length, 6);
  assert.ok(sample.some((u) => u.includes("/tools/")), "tools section represented");
  assert.ok(sample.some((u) => u.endsWith("/about")), "root page represented");
  assert.ok(sample.filter((u) => u.includes("/blog/")).length <= 3, "blog does not crowd out");
});

function fakePage(url, score, checkDefs, planItems) {
  return {
    url,
    report: {
      score, design: { score: 90 },
      checks: checkDefs.map(([id, status]) => ({
        id, status, severity: "major", title: { en: id, zh: id },
      })),
      actionPlan: { tiers: { P0: [], P1: planItems, P2: [] } },
      security: {
        score: 88, boundary: SECURITY_BOUNDARY,
        checks: [{ id: "sec-mixed-content", status: score < 60 ? "fail" : "pass" }],
      },
    },
  };
}

test("crawl: aggregation — average, worst, issue counts, merged plan dedupe", () => {
  const item = { id: "meta-description", source: "seo", tier: "P1", title: { en: "Meta", zh: "Meta" }, evidence: "missing", fix: { en: "f", zh: "f" }, effortHours: 0.5 };
  const pages = [
    fakePage("https://e.com/", 90, [["meta-description", "pass"]], []),
    fakePage("https://e.com/a", 50, [["meta-description", "fail"], ["h1", "warn"]], [item]),
    fakePage("https://e.com/b", 40, [["meta-description", "fail"]], [item]),
    { url: "https://e.com/dead", report: null, error: { code: "timeout" } },
  ];
  const agg = aggregateReports(pages, { homeUrl: "https://e.com/", sampled: 4, totalDiscovered: 40 });
  assert.equal(agg.averageScore, 60);
  assert.equal(agg.minScore, 40);
  assert.equal(agg.worstPages[0].url, "https://e.com/b");
  assert.equal(agg.failedPages[0].error, "timeout");
  const meta = agg.issues.find((i) => i.id === "meta-description");
  assert.equal(meta.affectedPages, 2);
  assert.equal(agg.actionPlan.tiers.P1.length, 1, "same issue merged once");
  assert.equal(agg.actionPlan.tiers.P1[0].affectedPages, 2);
  assert.equal(agg.security.mixedContentPages, 2);
  assert.match(agg.scope.note.zh, /抽樣/);
});

const GOOD_HEADERS = {
  "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=()",
  "server": "cloudflare",
};

test("security: good headers pass, missing headers warn, score reflects it", () => {
  const good = securityChecks({
    headers: GOOD_HEADERS, html: "<html></html>",
    finalUrl: "https://example.com/", httpsRedirect: true,
    sensitive: [{ path: "/.env", status: 404, exposed: false }],
  });
  assert.ok(good.every((c) => c.status === "pass"), JSON.stringify(good.filter((c) => c.status !== "pass")));
  assert.equal(securityScore(good), 100);

  const bare = securityChecks({
    headers: { server: "Apache/2.4.41 (Ubuntu)", "x-powered-by": "PHP/7.2.1" },
    html: `<img src="http://example.com/x.png"><form action="http://example.com/go"><input type="password"></form><script src="/js/jquery-1.12.4.min.js"></script>`,
    finalUrl: "https://example.com/", httpsRedirect: false,
    sensitive: [{ path: "/.env", status: 200, exposed: true }],
  });
  const byId = Object.fromEntries(bare.map((c) => [c.id, c.status]));
  assert.equal(byId["sec-csp"], "fail"); // strict 2026-12-17: missing CSP fails
  assert.equal(byId["sec-mixed-content"], "fail");
  assert.equal(byId["sec-form-transport"], "fail");
  assert.equal(byId["sec-version-leak"], "warn");
  assert.equal(byId["sec-old-js"], "fail");
  assert.equal(byId["sec-sensitive-files"], "fail");
  assert.ok(securityScore(bare) <= 30, "exposed sensitive file caps the score");
  // Evidence never contains file content, only path + status.
  const ev = bare.find((c) => c.id === "sec-sensitive-files").evidence.en;
  assert.match(ev, /\/\.env \(HTTP 200\)/);
});

test("security: sensitive signature — SPA fallback is not a leak", () => {
  const spa = "<!doctype html><html><head><title>App</title></head><body>KEY=notreal</body></html>";
  assert.equal(sensitiveSignature("env", spa, "text/html"), false);
  assert.equal(sensitiveSignature("env", "DB_HOST=localhost\nDB_PASS=secret123\nAPP_KEY=abc"), true);
  assert.equal(sensitiveSignature("git-head", "ref: refs/heads/main\n"), true);
  assert.equal(sensitiveSignature("git-head", spa, "text/html"), false);
  assert.equal(sensitiveSignature("sql", "CREATE TABLE users (id int);"), true);
  assert.equal(sensitiveSignature("zip", "PK\x03\x04rest"), true);
  assert.equal(sensitiveSignature("php-bak", "<?php define('DB_PASSWORD','x');"), true);
});

test("security: cookie flags, old libraries, directory listing", () => {
  const checks = securityChecks({
    headers: { ...GOOD_HEADERS, "set-cookie": ["session=abc; Path=/", "pref=1; Secure; HttpOnly; SameSite=Lax"] },
    html: "<title>Index of /uploads</title>",
    finalUrl: "https://example.com/uploads/",
  });
  const byId = Object.fromEntries(checks.map((c) => [c.id, c.status]));
  assert.equal(byId["sec-cookies"], "warn");
  assert.equal(byId["sec-dir-listing"], "fail");
  assert.equal(looksLikeDirectoryListing("<html><body>hello</body></html>"), false);
  assert.deepEqual(
    oldLibraryFindings(`<script src="https://cdn.example.com/jquery-3.7.1.min.js"></script>`), []);
  assert.equal(
    oldLibraryFindings(`<script src="/angular-1.8.3.min.js"></script>`)[0].name, "AngularJS");
});

test("security: exposed sensitive file lands in P0 of the merged plan", () => {
  const sec = securityChecks({
    headers: GOOD_HEADERS, html: "<html></html>", finalUrl: "https://e.com/",
    sensitive: [{ path: "/.git/HEAD", status: 200, exposed: true }],
  });
  const plan = buildActionPlan({
    report: { score: 95, caps: [], checks: [], priorities: [] },
    designChecks: [], securityChecks: sec,
  });
  assert.equal(plan.tiers.P0[0].id, "sec-sensitive-files");
  assert.equal(plan.tiers.P0[0].source, "security");
});

test("security: boundary copy is explicit and bilingual in UI + docs", () => {
  assert.match(SECURITY_BOUNDARY.en, /not a penetration test/);
  assert.match(SECURITY_BOUNDARY.zh, /不等於滲透測試/);
  assert.match(read("index.html"), /securityBoundary/);
  assert.match(read("assets/app.js"), /mode-crawl/);
  assert.match(read("assets/app.js"), /crawl=20|&crawl=/);
});

test("unlock: share-to-unlock deep check, honest intent, no price words in UI", () => {
  const app = read("assets/app.js");
  const html = read("index.html");
  assert.match(app, /site-health:deep-unlock/);
  assert.match(app, /navigator\.share/);
  assert.match(app, /#deep-unlock/);
  assert.match(app, /unlockTitle: "分享連結，免費解鎖安全檢查與 20 頁抽樣"/);
  assert.match(html, /unlock-panel/);
  for (const src of [app, html]) {
    assert.doesNotMatch(src, /NT\$|付費|收費|報價|price/i);
  }
});

test("UI redesign: plain headline, trio scores, P0 first, folded scope, deep CTA", () => {
  const app = read("assets/app.js");
  const html = read("index.html");
  const css = read("assets/style.css");
  // Result-oriented headline, bilingual; CTA wording.
  assert.match(app, /貼上網址，馬上看出\\n網站哪裡該先修/);
  assert.match(app, /Paste a URL\. See what to fix first\./);
  assert.match(app, /run: "立即健檢"/);
  // Three scores + summary + P0 + primary fix-spec action in result head.
  for (const id of ["trio-seo", "trio-design", "trio-security", "summary-line",
    "p0-list", "result-mode-tag", "scope-tags", "deep-cta", "deep-cta-btn",
    "crawl-p0-list", "crawl-fixprompt-btn", "crawl-worst-note"]) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  // Long methodology/boundary notes folded, short scope tags instead.
  assert.match(html, /<details class="scope-details"/);
  assert.match(app, /scopeTagsCrawl: \(n, total\) => `抽樣 \$\{n\}\/\$\{total\} 頁/);
  // Result view collapses hero to a re-test bar; one bright-green primary.
  assert.match(css, /body\.has-result \.hero-copy/);
  assert.match(css, /body\.has-result #run-btn\{background:transparent/);
  assert.match(app, /document\.body\.classList\.add\("has-result"\)/);
  // Unlock guidance also lives at the bottom of the single-page result.
  assert.match(app, /deepCtaTitle: "看全站？"/);
  assert.match(app, /\$\("deep-cta"\)\.hidden = isUnlocked\(\)/);
  // "Worst pages" relabelled to avoid the perfect-score paradox.
  assert.match(app, /crawlWorstTitle: "抽樣中相對最低的頁面"/);
  // Mode of the shown result is labelled, both modes.
  assert.match(app, /resultModeSingle: "單頁檢測"/);
  assert.match(app, /resultModeCrawl: "全站抽樣（20 頁）"/);
});

test("crawl lean pages reuse shared CSS cache for design signals", async () => {
  const { auditFetchedPage } = await import("../src/fetch-audit.js");
  const html = `<!doctype html><html lang="en"><head><title>Sub page title here</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="/assets/style.css"></head>
    <body><h1>Sub page</h1><p>${"word ".repeat(80)}</p></body></html>`;
  const cssCache = new Map([["https://a.example/assets/style.css",
    "body{font-size:16px}@media (max-width:640px){body{font-size:15px}}@media (max-width:1024px){body{font-size:16px}}"]]);
  const report = await auditFetchedPage(
    { html, finalUrl: "https://a.example/sub", status: 200, headers: {} },
    { lean: true, rawUrl: "https://a.example/sub",
      siteContext: { robotsTxt: { found: true, text: "" },
        sitemap: { found: true }, llmsTxt: { found: false }, cssCache } });
  const responsive = report.design.checks.find((c) => c.id === "d-responsive");
  assert.equal(responsive.status, "pass", JSON.stringify(responsive.evidence));
});
