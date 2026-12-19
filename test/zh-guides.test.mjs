// v1.12.0 guards: Traditional Chinese page, guide pages, og size,
// hreflang, no leftover neon colours, palette clustering, share text.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { clusterPaletteColours, staticDesignSignals } from "../src/design-signals.js";
import { buildShareData } from "../assets/share-text.js";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const index = read("index.html");
const zh = read("zh/index.html");
const sitemap = read("sitemap.xml");
const guides = ["guide/seo-checklist.html", "guide/security-headers.html"];

test("zh page exists, is Traditional Chinese, defaults to zh", () => {
  assert.ok(existsSync(new URL("zh/index.html", root)));
  assert.match(zh, /<html lang="zh-Hant" data-default-lang="zh">/);
  assert.match(zh, /<title>[^<]*網站健檢[^<]*<\/title>/);
  assert.match(zh, /rel="canonical" href="https:\/\/seo-audit-skill\.pages\.dev\/zh\/"/);
  assert.match(zh, /<h1[^>]*>[\s\S]*?[\u4e00-\u9fff][\s\S]*?<\/h1>/);
  // same working tool, relative assets so the GitHub Pages mirror works
  assert.match(zh, /src="\.\.\/assets\/app\.js"/);
  assert.match(zh, /href="\.\.\/assets\/style\.css"/);
  assert.ok(!zh.includes('src="assets/'), "zh assets must be ../assets");
  assert.match(read("assets/app.js"), /dataset\.defaultLang === "zh"/);
});

test("hreflang pairs home and zh page", () => {
  for (const html of [index, zh]) {
    assert.match(html, /hreflang="en" href="https:\/\/seo-audit-skill\.pages\.dev\/"/);
    assert.match(html, /hreflang="zh-Hant" href="https:\/\/seo-audit-skill\.pages\.dev\/zh\/"/);
    assert.match(html, /hreflang="x-default"/);
  }
});

test("og image size declared and twitter image present on all pages", () => {
  for (const html of [index, zh, ...guides.map(read)]) {
    assert.match(html, /property="og:image:width" content="1200"/);
    assert.match(html, /property="og:image:height" content="630"/);
    assert.match(html, /name="twitter:image"/);
  }
});

test("JSON-LD has WebSite + WebApplication + FAQPage, FAQ visible on page", () => {
  for (const html of [index, zh]) {
    for (const t of ["WebSite", "WebApplication", "FAQPage"]) {
      assert.ok(html.includes(`"@type":"${t}"`), t);
    }
    assert.match(html, /class="faq"/);
  }
});

test("guide pages exist, in sitemap, link back to the tool", () => {
  for (const g of guides) {
    assert.ok(existsSync(new URL(g, root)), g);
    const html = read(g);
    assert.match(html, /<html lang="zh-Hant">/);
    assert.match(html, /rel="canonical" href="https:\/\/seo-audit-skill\.pages\.dev\/guide\//);
    assert.match(html, /href="\.\.\/zh\/"/);
    assert.match(html, /href="\.\.\/assets\/style\.css"/);
    const slug = g.replace(".html", "");
    assert.ok(sitemap.includes(`https://seo-audit-skill.pages.dev/${slug}`), slug);
  }
  assert.ok(sitemap.includes("https://seo-audit-skill.pages.dev/zh/"));
});

test("home and zh link to both guides and each other (real internal links)", () => {
  assert.match(index, /href="guide\/seo-checklist"/);
  assert.match(index, /href="guide\/security-headers"/);
  assert.match(index, /href="zh\/"/);
  assert.match(zh, /href="\.\.\/guide\/seo-checklist"/);
  assert.match(zh, /href="\.\.\/guide\/security-headers"/);
  assert.match(zh, /href="\.\.\/">English<\/a>/);
});

test("style.css has no leftover neon colours", () => {
  const css = read("assets/style.css").toLowerCase();
  for (const bad of ["#9dff57", "#ffc24d", "#ff6b57", "#4dd0a6", "#6ab8ff", "#c792ea", "#6fce3a", "#57b52e"]) {
    assert.ok(!css.includes(bad), bad);
  }
});

test("palette clustering merges similar shades, keeps distinct hues apart", () => {
  const counts = (hexes) => new Map(hexes.map((h) => [h, 1]));
  // grey steps + near-identical surfaces merge
  assert.equal(clusterPaletteColours(counts(["111111", "222222"])), 1);
  assert.equal(clusterPaletteColours(counts(["f6f5f0", "eceae2"])), 1);
  // distinct status/hue colours stay separate
  assert.equal(clusterPaletteColours(counts(["c84319", "b4690e"])), 2);
  assert.equal(clusterPaletteColours(counts(["146c6e", "3e8e6e"])), 2);
  assert.equal(clusterPaletteColours(counts(["000000", "ffffff", "c84319"])), 3);
  // evidence reports clustered and raw counts, both languages
  const check = staticDesignSignals("<html><body>x</body></html>",
    ["#111 #222 #146c6e #c84319"]).find((c) => c.id === "d-palette");
  assert.match(check.evidence.en, /3 colours .* \(4 raw colour values/);
  assert.match(check.evidence.zh, /合併相近色後 .* 3 種顏色（原始顏色值 4 種/);
});

test("own stylesheet passes the palette check (dogfooding guard)", () => {
  // v1.16.3: print greys and chart colours consolidated into tokens;
  // the site must pass its own d-palette rule, not just preach it.
  const css = read("assets/style.css");
  const check = staticDesignSignals("<html><body>x</body></html>", [css])
    .find((c) => c.id === "d-palette");
  assert.equal(check.status, "pass", check.evidence.en);
});

test("share text carries the three scores when a report exists", () => {
  const report = { score: 94, design: { score: 88 }, security: { score: 100 }, finalUrl: "https://example.com/" };
  const zhShare = buildShareData(report, "zh", "fallback");
  assert.equal(zhShare.text, "我的網站 SEO 94、設計 88、安全 100，你的幾分？");
  assert.equal(zhShare.url, "https://seo-audit-skill.pages.dev/?url=https%3A%2F%2Fexample.com%2F");
  const enShare = buildShareData(report, "en", "fallback");
  assert.match(enShare.text, /SEO 94, design 88, security 100/);
  // no report / partial scores -> plain invitation, home page
  for (const bad of [null, {}, { score: 90, finalUrl: "https://x.example/" }]) {
    const d = buildShareData(bad, "zh", "fallback-text");
    assert.equal(d.text, "fallback-text");
    assert.equal(d.url, "https://seo-audit-skill.pages.dev/");
  }
  assert.match(read("assets/app.js"), /buildShareData\(lastReport, lang, I18N\[lang\]\.shareText\)/);
});

test("header has exactly one language switch (toggle, no duplicate link)", () => {
  for (const html of [index, zh]) {
    const header = html.match(/<header[\s\S]*?<\/header>/)[0];
    assert.equal((header.match(/id="lang-toggle"/g) || []).length, 1);
    assert.ok(!header.includes('>繁中版</a>'), "no duplicate zh link in header");
    assert.ok(!header.includes('>English</a>'), "no duplicate English link in header");
  }
  assert.ok(!zh.includes("網址不存。"), "plain wording");
});
