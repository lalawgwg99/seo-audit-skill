// geo-checks.test.mjs — v1.14.0 GEO schema checks: field completeness,
// FAQ visible-text consistency, entity signals, review markup,
// internal-link structure (orphan/dead-end/hub), autofix skeletons.
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/audit-core.js";
import { analyzeSite } from "../src/site-analysis.js";
import { planFixes, AUTOFIX_CATALOG } from "../src/autofix.js";

const ctx = {
  url: "https://shop.example/item", finalUrl: "https://shop.example/item",
  status: 200, robotsTxt: { found: true, text: "User-agent: *\nAllow: /", hasSitemapRef: true },
  sitemap: { found: true }, llmsTxt: { found: false },
};
const page = (ld, body = "<h1>手工皂</h1><p>天然手工皂，溫和清潔。</p>") =>
  `<html lang="zh-Hant"><head><title>手工皂商品頁面標題測試用</title>` +
  (ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : "") +
  `</head><body>${body}</body></html>`;
const checkOf = (html, id) => analyze(html, ctx).checks.find((c) => c.id === id);

test("schema-fields: complete Product passes, evidence lists fields", () => {
  const c = checkOf(page({
    "@context": "https://schema.org", "@type": "Product", name: "手工皂",
    offers: { "@type": "Offer", price: "350", priceCurrency: "TWD", availability: "https://schema.org/InStock" },
    aggregateRating: { "@type": "AggregateRating", ratingValue: "4.8", reviewCount: "12" },
  }), "schema-fields");
  assert.equal(c.status, "pass");
  assert.match(c.evidence, /offers\.price/);
  assert.match(c.evidence, /aggregateRating present/);
});

test("schema-fields: Product missing availability warns", () => {
  const c = checkOf(page({
    "@type": "Product", name: "手工皂",
    offers: { "@type": "Offer", price: "350", priceCurrency: "TWD" },
  }), "schema-fields");
  assert.equal(c.status, "warn");
  assert.match(c.evidence, /missing: offers\.availability/);
});

test("schema-fields: Product without offers/price fails", () => {
  const c = checkOf(page({ "@type": "Product", name: "手工皂" }), "schema-fields");
  assert.equal(c.status, "fail");
});

test("schema-fields: Review author/ratingValue judged", () => {
  const ok = checkOf(page({
    "@type": "Review", author: { "@type": "Person", name: "小明" },
    reviewRating: { "@type": "Rating", ratingValue: "5" },
  }), "schema-fields");
  assert.equal(ok.status, "pass");
  const warn = checkOf(page({
    "@type": "Review", reviewRating: { "@type": "Rating", ratingValue: "5" },
  }), "schema-fields");
  assert.equal(warn.status, "warn");
  const fail = checkOf(page({ "@type": "Review" }), "schema-fields");
  assert.equal(fail.status, "fail");
});

test("schema-fields: VideoObject fields + embed without schema", () => {
  const ok = checkOf(page({
    "@type": "VideoObject", name: "介紹影片",
    thumbnailUrl: "https://shop.example/t.jpg", uploadDate: "2026-12-01",
  }), "schema-fields");
  assert.equal(ok.status, "pass");
  const warn = checkOf(page({
    "@type": "VideoObject", name: "介紹影片", thumbnailUrl: "https://shop.example/t.jpg",
  }), "schema-fields");
  assert.equal(warn.status, "warn");
  assert.match(warn.evidence, /uploadDate/);
  const embed = checkOf(page(null,
    `<h1>影片頁</h1><iframe src="https://www.youtube.com/embed/abc"></iframe>`), "schema-fields");
  assert.equal(embed.status, "warn");
  assert.match(embed.evidence, /no VideoObject/);
});

test("schema-fields: not applicable -> unknown, never a penalty", () => {
  const c = checkOf(page(null), "schema-fields");
  assert.equal(c.status, "unknown");
  assert.equal(c.earned, null);
});

test("review-markup: commerce/local only", () => {
  const product = { "@type": "Product", name: "手工皂",
    offers: { price: "350", priceCurrency: "TWD", availability: "https://schema.org/InStock" } };
  assert.equal(checkOf(page(product), "review-markup").status, "warn");
  const withRating = { ...product,
    aggregateRating: { "@type": "AggregateRating", ratingValue: "4.8", reviewCount: "9" } };
  assert.equal(checkOf(page(withRating), "review-markup").status, "pass");
  assert.equal(checkOf(page(null), "review-markup").status, "unknown");
  const local = { "@type": "LocalBusiness", name: "小店" };
  assert.equal(checkOf(page(local), "review-markup").status, "warn");
});

test("entity-signals: pass with sameAs, warn without, fail unnamed", () => {
  const pass = checkOf(page({
    "@type": "Organization", name: "小店", sameAs: ["https://github.com/example"],
  }), "entity-signals");
  assert.equal(pass.status, "pass");
  const warn = checkOf(page({ "@type": "Organization", name: "小店" }), "entity-signals");
  assert.equal(warn.status, "warn");
  assert.match(warn.evidence, /sameAs/);
  const fail = checkOf(page({ "@type": "Organization", url: "https://shop.example" }), "entity-signals");
  assert.equal(fail.status, "fail");
  const authorOnly = checkOf(page({
    "@type": "Article", headline: "手工皂", author: { "@type": "Person", name: "小明" },
  }), "entity-signals");
  assert.equal(authorOnly.status, "warn");
  assert.equal(checkOf(page(null), "entity-signals").status, "unknown");
});

test("faq-consistency: visible Q&A passes", () => {
  const ld = { "@type": "FAQPage", mainEntity: [
    { "@type": "Question", name: "運費多少？",
      acceptedAnswer: { "@type": "Answer", text: "滿千免運，未滿收 60 元。" } },
  ] };
  const body = "<h1>常見問題</h1><details><summary>運費多少？</summary><p>滿千免運，未滿收 60 元。</p></details>";
  assert.equal(checkOf(page(ld, body), "faq-consistency").status, "pass");
});

test("faq-consistency: question not visible fails with evidence", () => {
  const ld = { "@type": "FAQPage", mainEntity: [
    { "@type": "Question", name: "有海外配送嗎？",
      acceptedAnswer: { "@type": "Answer", text: "有，全球配送。" } },
  ] };
  const c = checkOf(page(ld, "<h1>常見問題</h1><p>這裡沒有問答。</p>"), "faq-consistency");
  assert.equal(c.status, "fail");
  assert.match(c.evidence, /有海外配送嗎/);
});

test("faq-consistency: answer mismatch warns; no FAQ -> unknown", () => {
  const ld = { "@type": "FAQPage", mainEntity: [
    { "@type": "Question", name: "運費多少？",
      acceptedAnswer: { "@type": "Answer", text: "全站免運費，永遠不用付運費。" } },
  ] };
  const body = "<h1>常見問題</h1><details><summary>運費多少？</summary><p>滿千免運。</p></details>";
  assert.equal(checkOf(page(ld, body), "faq-consistency").status, "warn");
  assert.equal(checkOf(page(null), "faq-consistency").status, "unknown");
});

test("faq fix text is honest about discontinued rich results", () => {
  const c = checkOf(page(null), "faq-consistency");
  assert.match(c.fix.zh, /豐富結果 2023 年起已限縮/);
  assert.match(c.fix.en, /restricted since 2023/);
  assert.doesNotMatch(c.fix.zh + c.fix.en, /引用率|引用機率|citation rate/i);
});

// --- internal-link structure ---
const mkPage = (url, links) => ({
  url, report: { score: 80 },
  html: `<html><head><title>${url}</title></head><body>` +
    links.map((l) => `<a href="${l}">x</a>`).join("") + "</body></html>",
});

test("link structure: orphan, dead end and hub detected", () => {
  const home = "https://s.example/";
  const pages = [
    mkPage(home, ["/a", "/b", "/c", "/d", "/e"]),
    mkPage("https://s.example/a", ["/"]),
    mkPage("https://s.example/b", ["/"]),
    mkPage("https://s.example/c", ["/"]),
    mkPage("https://s.example/d", ["/"]),
    mkPage("https://s.example/e", []),          // dead end
    mkPage("https://s.example/orphan", ["/"]),  // orphan
  ];
  const a = analyzeSite(pages, { homeUrl: home });
  assert.equal(a.linkStructure.orphanPages, 1);
  assert.deepEqual(a.linkStructure.orphanExamples, ["https://s.example/orphan"]);
  assert.equal(a.linkStructure.deadEndPages, 1);
  assert.equal(a.linkStructure.hub.url, home);
  assert.match(a.linkStructure.note.zh, /不是主題權重/);
  assert.ok(a.findings.some((f) => f.id === "orphan-pages"));
  assert.ok(a.findings.some((f) => f.id === "dead-end-pages"));
  assert.ok(!a.findings.some((f) => f.id === "no-hub-page"));
});

test("link structure: no hub in a flat sample is flagged as heuristic", () => {
  const pages = ["https://s.example/", "/a", "/b", "/c", "/d", "/e"]
    .map((u) => mkPage(u.startsWith("http") ? u : "https://s.example" + u, ["/"]));
  const a = analyzeSite(pages, { homeUrl: "https://s.example/" });
  assert.equal(a.linkStructure.hub, null);
  assert.ok(a.findings.some((f) => f.id === "no-hub-page"));
});

// --- autofix skeletons ---
const shopHtml = `<html><head><title>小店手工皂</title></head><body>
<h1>手工皂</h1><p>NT$ 350，點加入購物車結帳。★★★★★ 客人好評。</p>
<details><summary>怎麼買？</summary><p>點加入購物車結帳即可。</p></details>
<details><summary>運費多少？</summary><p>滿千免運，未滿收 60 元。</p></details>
</body></html>`;

test("autofix: FAQ/Organization/Product/Review skeletons added once", () => {
  const plan = planFixes({ "index.html": shopHtml }, { siteUrl: "https://shop.example" });
  const ids = plan.fixes.map((f) => f.id);
  for (const id of ["faq-schema", "organization-schema", "product-schema", "review-schema"]) {
    assert.ok(ids.includes(id), `missing ${id}`);
    assert.ok(AUTOFIX_CATALOG.some((c) => c.id === id), `catalog missing ${id}`);
  }
  const after = plan.changes.find((c) => c.path === "index.html").after;
  // FAQ built from visible Q&A; Review placeholders are TODO, never invented.
  assert.match(after, /"@type":"FAQPage"/);
  assert.match(after, /運費多少/);
  assert.match(after, /TODO: 評價者姓名/);
  assert.doesNotMatch(after, /aggregateRating/);
  // Manual notes flag every placeholder for human confirmation.
  for (const id of ["faq-schema", "organization-schema", "product-schema", "review-schema"]) {
    assert.ok(plan.manual.some((m) => m.id === id), `manual note missing ${id}`);
  }
  // Idempotent: second run adds none of the four again.
  const files2 = { "index.html": after };
  for (const c of plan.changes) if (c.path !== "index.html") files2[c.path] = c.after;
  const plan2 = planFixes(files2, { siteUrl: "https://shop.example" });
  assert.deepEqual(plan2.fixes.filter((f) => f.id.endsWith("-schema")), []);
});

test("autofix: no signals -> no schema skeletons invented", () => {
  const plain = `<html><head><title>關於我們</title></head><body><h1>關於</h1><p>我們是一間小店。</p></body></html>`;
  const plan = planFixes({ "about.html": plain }, { siteUrl: "https://shop.example" });
  assert.deepEqual(
    plan.fixes.filter((f) => ["faq-schema", "product-schema", "review-schema"].includes(f.id)), []);
});
