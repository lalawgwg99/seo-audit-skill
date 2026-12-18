import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const pages = [read("index.html"), read("zh/index.html")];
const app = read("assets/app.js");
const css = read("assets/style.css");

test("fold: X simulator folded by default, honesty line stays visible outside", () => {
  for (const html of pages) {
    assert.match(html, /<details class="fold-block x-sim-fold">/);
    assert.ok(!/<details class="fold-block x-sim-fold" open>/.test(html));
    // simulation disclaimer is before (outside) the fold, not hidden in it
    assert.ok(html.indexOf('data-i18n="toolXSimDesc"') < html.indexOf("x-sim-fold"));
    assert.ok(html.indexOf('id="x-sim-grid"') > html.indexOf("x-sim-fold"));
    // draft honesty (not a score / never leaves browser) stays visible
    assert.match(html, /data-i18n="toolXDesc"/);
  }
  assert.match(app, /toolXSimFold: "權重試算（點開試算）"/);
  assert.match(app, /toolXSimFold: "Weight simulator \(tap to open\)"/);
});

test("fold: X draft results expand todo, fold passed signals", () => {
  assert.match(app, /const todo = r\.checks\.filter\(\(c\) => c\.status !== "pass"\)/);
  assert.match(app, /x-passed-fold/);
  assert.match(app, /xPassedFold: \(n\) => `已有的 \$\{n\} 項訊號（點開看）`/);
});

test("fold: ai preview code, result charts and dimensions folded, titles visible", () => {
  for (const html of pages) {
    assert.match(html, /<details class="fold-block ai-preview-fold">/);
    assert.match(html, /<details class="fold-block charts-fold">/);
    assert.match(html, /<details class="fold-block dims-fold">/);
    assert.ok(html.indexOf('data-i18n="aiPreviewTitle"') < html.indexOf("ai-preview-fold"));
    assert.ok(!/<details class="fold-block (ai-preview|charts|dims)-fold" open>/.test(html));
  }
  for (const key of ["aiPreviewFold", "chartsFold", "dimsFold"]) {
    assert.equal(app.split(`${key}:`).length - 1, 2, `${key} needs en+zh`);
  }
});

test("fold: category and result views drop unrelated blocks", () => {
  assert.match(app, /document\.body\.dataset\.cat = cat;/);
  for (const html of pages) assert.match(html, /<body data-cat="site">/);
  assert.match(css, /body\[data-cat="tools"\] \.sample-card/);
  assert.match(css, /body\[data-cat="tools"\] \.how-grid/);
  assert.match(css, /body\.has-result \.guide-links,body\.has-result \.faq\{display:none\}/);
});

test("fold: guide TOC folded on mobile, open on desktop, anchors kept", () => {
  for (const g of ["guide/seo-checklist.html", "guide/security-headers.html"]) {
    const html = read(g);
    assert.match(html, /<details class="guide-toc guide-toc-fold">/);
    assert.match(html, /<summary>目錄：共 \d+ 項（點開跳到該項）<\/summary>/);
    assert.match(html, /min-width: 761px/);
    assert.ok((html.match(/href="#/g) || []).length >= 8, `${g} toc anchors kept`);
  }
  // fold summaries are touch-sized
  assert.match(css, /\.guide-toc-fold>summary\{min-height:48px/);
  assert.match(css, /\.fold-block>summary\{min-height:48px/);
});
