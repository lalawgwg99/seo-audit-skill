// v1.19.0: AI readiness + lead check + file generator + layout map.
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/audit-core.js";
import { aiReadiness, leadCheck } from "../src/subjects.js";
import { generateFiles } from "../src/file-generator.js";
import { buildLayoutMap } from "../src/layout-map.js";
import { readFileSync } from "node:fs";

const ctx = { url: "https://example.com/", finalUrl: "https://example.com/", status: 200,
  robotsTxt: { found: true, text: "User-agent: *\nAllow: /\nSitemap: https://example.com/sitemap.xml\n", hasSitemapRef: true },
  sitemap: { found: true, url: "https://example.com/sitemap.xml" } };
const rich = `<html lang="en"><head><title>Example Shop — Quality Widgets Online</title>
<meta name="description" content="${"Quality widgets shipped fast with honest prices and real reviews from happy customers everywhere today. ".slice(0, 120)}">
<link rel="canonical" href="https://example.com/">
<meta property="og:title" content="Example Shop"><meta property="og:description" content="Widgets">
<meta property="og:image" content="https://example.com/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"Example Shop","sameAs":["https://github.com/example"]},{"@type":"WebSite","name":"Example Shop"}]}</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-ABC123"></script></head>
<body><header><nav><a href="/a">A page</a></nav></header><main><h1>Example Shop</h1><h2>Widgets</h2><h2>About</h2>
<p>${"word ".repeat(700)}</p>
<form action="https://example.com/contact" method="post"><input name="email"></form>
<a href="tel:+886912345678">Call us</a></main><footer>Example Shop</footer></body></html>`;

test("ai readiness is an independent subject, SEO total unchanged by it", () => {
  const r = analyze(rich, ctx);
  assert.ok(r.aiReadiness.score >= 80, `ai ${r.aiReadiness.score}`);
  assert.match(r.aiReadiness.note.zh, /不保證被引用/);
  assert.match(r.aiReadiness.note.en, /does not promise citations/);
  // Same page scored twice: subject never feeds the SEO total.
  assert.equal(analyze(rich, ctx).score, r.score);
});

test("ai readiness penalises blocked AI search crawlers", () => {
  const blocked = { ...ctx, robotsTxt: { found: true, hasSitemapRef: true,
    text: "User-agent: OAI-SearchBot\nDisallow: /\nUser-agent: Claude-SearchBot\nDisallow: /\nUser-agent: PerplexityBot\nDisallow: /\nUser-agent: Applebot\nDisallow: /\n" } };
  const a = analyze(rich, ctx).aiReadiness.score;
  const b = analyze(rich, blocked).aiReadiness.score;
  assert.ok(b < a, `${b} < ${a}`);
});

test("private mode: no AI readiness, lead check still runs", () => {
  const r = analyze(rich, { ...ctx, intent: "private" });
  assert.equal(r.aiReadiness, null);
  assert.ok(r.lead && typeof r.lead.score === "number");
});

test("lead check: installed analytics + form + contact passes", () => {
  const lead = leadCheck(rich, { finalUrl: "https://example.com/" });
  assert.equal(lead.checks.find((c) => c.id === "lead-analytics").status, "pass");
  assert.equal(lead.checks.find((c) => c.id === "lead-form").status, "pass");
  assert.equal(lead.checks.find((c) => c.id === "lead-contact").status, "pass");
  assert.match(lead.note.zh, /絕不代送表單/);
});

test("lead check: http form action and no contact fail honestly", () => {
  const lead = leadCheck(`<form action="http://example.com/send"></form>`, { finalUrl: "https://example.com/" });
  assert.equal(lead.checks.find((c) => c.id === "lead-form").status, "fail");
  assert.equal(lead.checks.find((c) => c.id === "lead-contact").status, "fail");
  assert.equal(lead.checks.find((c) => c.id === "lead-analytics").status, "warn");
});

test("file generator: only supplied URLs, same origin, escaped", () => {
  const r = generateFiles({ siteUrl: "example.com", urls: ["/about", "https://example.com/a?x=1&y=2", "https://evil.com/x", "not a url ::", "/about"] });
  assert.equal(r.urlCount, 3);
  assert.equal(r.skipped, 2);
  assert.match(r.sitemap, /x=1&amp;y=2/);
  assert.doesNotMatch(r.sitemap, /evil\.com/);
  assert.match(r.robots, /Sitemap: https:\/\/example\.com\/sitemap\.xml/);
  assert.match(r.llms, /TODO/);
  assert.equal(generateFiles({ siteUrl: "" }).error, "invalid site URL");
});

test("layout map is a labelled schematic with pins in regions", () => {
  const r = analyze(rich, ctx);
  assert.equal(r.layoutMap.schematic, true);
  assert.match(r.layoutMap.note.zh, /不是截圖/);
  const map = buildLayoutMap("<main></main>", [{ id: "lead-form", status: "fail", title: { en: "Form", zh: "表單" } }]);
  assert.equal(map.pins[0].region, "form");
  assert.equal(map.regions.find((x) => x.id === "header").present, false);
});

test("guide article exists, in sitemap, FAQ matches visible text", () => {
  const guide = readFileSync(new URL("../guide/seo-aeo-geo.html", import.meta.url), "utf8");
  const sitemap = readFileSync(new URL("../sitemap.xml", import.meta.url), "utf8");
  assert.match(sitemap, /guide\/seo-aeo-geo/);
  assert.match(guide, /沒有 GEO 秘訣/);
  for (const q of ["SEO、AEO、GEO 要分開做三套嗎？", "llms.txt 要放嗎？"])
    assert.ok(guide.split(q).length >= 3, q); // JSON-LD + heading
});

test("homepage demo fold and generator tool present in both languages", () => {
  for (const f of ["../index.html", "../zh/index.html"]) {
    const html = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.match(html, /sample-demo-fold/);
    assert.match(html, /id="gen-form"/);
    assert.match(html, /id="subjects-fold"/);
    assert.match(html, /id="layout-fold"/);
  }
});
