import { test } from "node:test";
import assert from "node:assert/strict";
import { planFixes, planToPatch, prBody, AUTOFIX_CATALOG, MANUAL_ONLY } from "../src/autofix.js";
import { analyze } from "../src/audit-core.js";

const SITE = "https://example-shop.tw";
const BROKEN = {
  "index.html": `<!doctype html>
<html>
<head><title>範例小店</title></head>
<body>
<h1>範例小店</h1>
<p>我們賣手工果醬，用台灣在地水果，小批量製作，歡迎訂購宅配到府。</p>
<img src="images/strawberry-jam.jpg">
<img src="images/IMG_2041.jpg" alt="草莓果醬">
</body>
</html>
`,
  "about.html": `<!doctype html><html lang="zh-Hant"><head><title>關於我們</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="範例小店的故事與聯絡方式，歡迎來信詢問批發與宅配。">
</head><body><h1>關於</h1><p>這是關於頁面，介紹店家的由來與聯絡資訊，內容足夠長可以當摘要。</p></body></html>`,
  "assets/favicon.svg": "<svg></svg>",
};

test("autofix adds missing mechanical tags, creates robots/sitemap/_headers", () => {
  const plan = planFixes(BROKEN, { siteUrl: SITE });
  const ids = new Set(plan.fixes.map((f) => f.id));
  for (const id of ["meta-description", "canonical", "og-basic", "twitter-card",
    "json-ld", "viewport", "lang", "favicon", "img-alt", "robots-txt",
    "sitemap", "security-headers"]) {
    assert.ok(ids.has(id), `missing fix ${id}`);
  }
  const home = plan.changes.find((c) => c.path === "index.html").after;
  assert.match(home, /<html lang="zh-Hant">/);
  assert.match(home, /rel="canonical" href="https:\/\/example-shop\.tw\/"/);
  assert.match(home, /property="og:title" content="範例小店"/);
  assert.match(home, /name="twitter:card"/);
  assert.match(home, /application\/ld\+json/);
  assert.match(home, /alt="strawberry jam"/);
  // existing alt untouched
  assert.match(home, /alt="草莓果醬"/);
  const robots = plan.changes.find((c) => c.path === "robots.txt").after;
  assert.match(robots, /Sitemap: https:\/\/example-shop\.tw\/sitemap\.xml/);
  const headers = plan.changes.find((c) => c.path === "_headers").after;
  assert.match(headers, /X-Content-Type-Options: nosniff/);
  assert.doesNotMatch(headers, /Content-Security-Policy/);
});

test("autofix never rewrites visible copy, title or headings", () => {
  const plan = planFixes(BROKEN, { siteUrl: SITE });
  const home = plan.changes.find((c) => c.path === "index.html").after;
  assert.match(home, /<title>範例小店<\/title>/);
  assert.match(home, /<h1>範例小店<\/h1>/);
  assert.match(home, /我們賣手工果醬/);
  for (const m of MANUAL_ONLY) assert.ok(m.zh && m.en);
});

test("autofix is idempotent", () => {
  const first = planFixes(BROKEN, { siteUrl: SITE });
  const fixed = { ...BROKEN };
  for (const c of first.changes) fixed[c.path] = c.after;
  const second = planFixes(fixed, { siteUrl: SITE });
  assert.equal(second.changes.length, 0);
  assert.equal(second.fixes.length, 0);
});

test("autofix improves the local SEO score and patch/body are sane", () => {
  const plan = planFixes(BROKEN, { siteUrl: SITE });
  const ctx = { url: SITE, finalUrl: SITE, status: 200, robotsTxt: null, sitemap: null };
  const before = analyze(BROKEN["index.html"], ctx).score;
  const after = analyze(plan.changes.find((c) => c.path === "index.html").after, ctx).score;
  assert.ok(after > before, `${before} -> ${after}`);
  const patch = planToPatch(plan);
  assert.match(patch, /--- a\/index\.html/);
  assert.match(patch, /\+.*canonical/);
  const body = prBody(plan, { siteUrl: SITE, lang: "zh", scores: { before, after } });
  assert.match(body, /沒改任何可見文案/);
  assert.match(body, /需要人工確認/);
  assert.match(body, /alt/);
});

test("autofix without site-url skips canonical/sitemap instead of guessing", () => {
  const plan = planFixes(BROKEN, {});
  const home = plan.changes.find((c) => c.path === "index.html").after;
  assert.doesNotMatch(home, /rel="canonical"/);
  assert.ok(!plan.changes.some((c) => c.path === "sitemap.xml"));
  assert.ok(plan.manual.some((m) => m.id === "canonical"));
});

test("catalog is bilingual and price-free", () => {
  for (const c of AUTOFIX_CATALOG) assert.ok(c.en && c.zh);
  const all = JSON.stringify([AUTOFIX_CATALOG, MANUAL_ONLY]);
  assert.doesNotMatch(all, /NT\$|US\$|價格|收費|付費/);
});
