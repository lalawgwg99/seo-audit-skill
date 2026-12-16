import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeSite } from "../src/site-analysis.js";
import { siteTypeChecks } from "../src/site-type-checks.js";
import { aggregateReports } from "../src/crawl.js";

const page = (url, html, extra = {}) => ({
  url, finalUrl: extra.finalUrl || url, html,
  report: extra.report || { score: 90, checks: [], design: { score: 90, checks: [] },
    actionPlan: { tiers: { P0: [], P1: [], P2: [] } } },
  error: extra.error || null,
});
const doc = ({ title, desc, canonical, hreflang = "", links = [] }) =>
  `<html><head><title>${title}</title>` +
  (desc ? `<meta name="description" content="${desc}">` : "") +
  (canonical ? `<link rel="canonical" href="${canonical}">` : "") + hreflang +
  `</head><body>${links.map((l) => `<a href="${l}">x</a>`).join("")}</body></html>`;

test("site analysis: dup titles/descriptions, orphans, depth, canonical, hreflang, broken, redirects", () => {
  const pages = [
    page("https://a.example/", doc({ title: "Home", desc: "d1",
      canonical: "https://a.example/",
      hreflang: `<link rel="alternate" hreflang="en" href="https://a.example/en">`,
      links: ["/b", "/gone", "/old"] })),
    page("https://a.example/b", doc({ title: "Same", desc: "dup",
      canonical: "https://a.example/other", links: ["/"] })),
    page("https://a.example/c", doc({ title: "Same", desc: "dup", links: [] })),
    page("https://a.example/en", doc({ title: "EN", desc: "en", links: [] })),
    page("https://a.example/old", doc({ title: "Old", desc: "old", links: ["/"] }),
      { finalUrl: "https://a.example/new" }),
    { url: "https://a.example/gone", finalUrl: "https://a.example/gone",
      html: "", report: null, error: { code: "http-404" } },
  ];
  const r = analyzeSite(pages, { homeUrl: "https://a.example/" });
  const byId = Object.fromEntries(r.findings.map((f) => [f.id, f]));
  assert.equal(byId["dup-title"].count, 1);
  assert.equal(byId["dup-description"].count, 1);
  assert.ok(byId["orphan-pages"].examples.some((u) => u.endsWith("/c")));
  assert.ok(byId["broken-links"].examples.some((u) => u.endsWith("/gone")));
  assert.ok(byId["redirect-pages"].examples.some((u) => u.endsWith("/old")));
  assert.ok(byId["canonical-elsewhere"].examples.some((u) => u.endsWith("/b")));
  assert.ok(byId["hreflang-not-reciprocal"].count >= 1);
  assert.equal(r.linkDepth.maxDepth >= 1, true);
  assert.match(r.boundary.zh, /抽樣/);
});

test("site analysis flows into crawl aggregate", () => {
  const pages = [page("https://a.example/", doc({ title: "H", desc: "d", links: ["/b"] })),
    page("https://a.example/b", doc({ title: "B", desc: "d2", links: ["/"] }))];
  const agg = aggregateReports(pages, { homeUrl: "https://a.example/" });
  assert.ok(agg.siteAnalysis);
  assert.ok(Array.isArray(agg.siteAnalysis.findings));
});

test("site-type checks: commerce/local/content/ai, non-applicable not penalised", () => {
  const shop = siteTypeChecks({
    type: "commerce",
    html: `<html><body>價格 NT$100 加入購物車<script type="application/ld+json">
      {"@type":"Product","name":"x","offers":{"@type":"Offer","price":"100"}}</script></body></html>`,
    robotsTxt: "User-agent: GPTBot\nDisallow: /\n", llmsTxt: { found: false },
  });
  const ids = Object.fromEntries(shop.checks.map((c) => [c.id, c.status]));
  assert.equal(ids["st-product-schema"], "pass");
  assert.equal(ids["st-product-price"], "pass");
  assert.equal(ids["st-product-availability"], "warn");
  assert.equal(ids["st-ai-crawlers"], "info");

  const local = siteTypeChecks({ type: "other",
    html: `<html><body>營業時間 09:00-21:00 地址 台北市
      <a href="https://maps.google.com/?q=shop">地圖</a>
      <script type="application/ld+json">{"@type":"LocalBusiness","openingHours":"Mo-Su 09:00-21:00","address":"台北市"}</script>
      </body></html>`, robotsTxt: "", llmsTxt: { found: true, linkCount: 3 } });
  const lids = Object.fromEntries(local.checks.map((c) => [c.id, c.status]));
  assert.equal(lids["st-local-schema"], "pass");
  assert.equal(lids["st-local-hours"], "pass");
  assert.equal(lids["st-llms-txt"], "pass");

  const content = siteTypeChecks({ type: "content",
    html: `<html><body><article><h2>小標</h2><time datetime="2026-12-01">12/1</time>
      作者 王小明 <a href="/about">關於</a> <a href="/contact">聯絡</a></article></body></html>`,
    robotsTxt: "", llmsTxt: { found: false } });
  const cids = Object.fromEntries(content.checks.map((c) => [c.id, c.status]));
  assert.equal(cids["st-content-author"], "pass");
  assert.equal(cids["st-content-about-contact"], "pass");
  assert.equal(cids["st-content-structure"], "pass");

  const tool = siteTypeChecks({ type: "tool",
    html: "<html><body>計算機</body></html>", robotsTxt: "", llmsTxt: { found: false } });
  assert.equal(tool.checks.some((c) => c.id.startsWith("st-product")), false);
  assert.match(tool.note.zh, /不扣分/);
});
