import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = read("assets/app.js");
const css = read("assets/style.css");
const pages = ["index.html", "zh/index.html"].map(read);

test("gemini-fixes: one score-colour rule everywhere", () => {
  assert.match(app, /s >= 80 \? "var\(--signal\)" : s >= 50 \? "var\(--warn\)" : "var\(--fail\)"/);
  assert.match(app, /score >= 80 \? "#146C6E" : score >= 50 \? "#96560A" : "#C84319"/);
  for (const html of pages) {
    assert.match(html, /sample-num num-fail">48</); // 48 is red-orange
    assert.match(html, /sample-num num-warn">75</); // 75 is amber
    assert.doesNotMatch(html, /num-ok">75</);
  }
});

test("gemini-fixes: no paywall wording, share-to-see instead", () => {
  for (const src of [app, ...pages]) assert.doesNotMatch(src, /未解鎖/);
  assert.match(app, /lockedShort: "分享即看"/);
  assert.match(app, /sampleLockedSub: "免費・免登入"/);
  assert.match(app, /unlockTitle: "分享連結，免費解鎖安全檢查與 20 頁抽樣"/);
});

test("gemini-fixes: single example entry, honest sample P0s", () => {
  for (const html of pages) {
    assert.doesNotMatch(html, /example-btn/);
    assert.equal((html.match(/id="sample-btn"/g) || []).length, 1);
    assert.match(html, /<strong>P0<\/strong> <span data-i18n="sampleFix1">/);
    assert.match(html, /<strong>P0<\/strong> <span data-i18n="sampleFix2">/);
  }
  assert.match(app, /共 10 件 P0，先秀最急兩件/);
});

test("gemini-fixes: same header on home, guides and privacy", () => {
  for (const html of pages) {
    assert.match(html, /class="cat-nav"/);
    assert.match(html, /data-i18n="catGuide"/);
    assert.equal((html.match(/id="lang-toggle"/g) || []).length, 1);
  }
  for (const f of ["guide/seo-checklist.html", "guide/security-headers.html", "privacy.html"]) {
    const html = read(f);
    assert.match(html, /class="cat-nav"/, f);
    assert.match(html, /cat-btn cat-link/, f);
    assert.doesNotMatch(html, /guide-nav/, f);
  }
  assert.match(css, /#lang-toggle\{border:0/);
});

test("gemini-fixes: result page tabs, accordion, retest bar, unlock slot", () => {
  for (const html of pages) {
    for (const id of ["retest-btn", "plan-tabs", "crawl-plan-tabs", "crawl-retest-btn"]) {
      assert.match(html, new RegExp(`id="${id}"`), id);
    }
    assert.doesNotMatch(html, /id="top3"|id="action-plan"|id="crawl-plan"/);
  }
  assert.match(app, /function renderPlanTabs/);
  assert.match(app, /function planItemHtml/);
  assert.match(app, /children\[2\]\.after\(unlockPanel\)/);
  assert.match(app, /job-head-btn/);
  // job id only in the technical-evidence line, not the title row
  assert.doesNotMatch(app, /<span class="job-tag">/);
  assert.match(app, /techEvidence: "技術證據"/);
  // summary is a judgment sentence under the scores (2026-12-21 design
  // rule), not a repeat of the three scores or a bare count
  assert.match(app, /function judgmentLine\(tiers, crawl = false\)/);
  assert.match(app, /最嚴重的是/);
});

test("gemini-fixes: evidence and titles in plain Chinese", () => {
  assert.match(app, /replace\(\/\^missing/);
  assert.match(app, /"找不到"/);
  const core = read("src/audit-core.js");
  assert.match(core, /搜尋摘要（meta description）/);
  assert.doesNotMatch(core, /Meta description 描述/);
});

test("gemini-fixes: AI preview replaces the three-item list", () => {
  for (const html of pages) {
    assert.match(html, /class="ai-preview"/);
    assert.doesNotMatch(html, /get-three|get-list/);
    assert.match(html, /J01\. \[P0\] Meta description/);
  }
});

test("gemini-fixes: guide TOC anchors match headings, CTA blocks present", () => {
  for (const f of ["guide/seo-checklist.html", "guide/security-headers.html"]) {
    const html = read(f);
    const toc = [...html.matchAll(/href="#([\w-]+)"/g)].map((m) => m[1]);
    const ids = [...html.matchAll(/<h2 id="([\w-]+)"/g)].map((m) => m[1]);
    assert.deepEqual(toc, ids, f);
    assert.ok(ids.length >= 6, f);
    assert.equal((html.match(/guide-cta-block/g) || []).length, 2, f);
    assert.match(html, /共 \d+ 項/, f);
  }
});
