import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../assets/style.css", import.meta.url), "utf8");

test("gemini-ui: warm paper theme, status colours only", () => {
  assert.match(css, /--bg:#F6F5F0/);
  assert.match(css, /--ink:#141413/);
  assert.match(css, /--fail:#C84319/);
});

test("gemini-ui: sample diagnosis on first screen with real example scores", () => {
  const i = html.indexOf('id="sample-card"');
  assert.ok(i > 0 && i < html.indexOf('class="ai-preview"'));
  assert.match(html, /sample-num num-fail">48</);
  assert.match(html, /sample-num num-warn">75</);
  assert.match(app, /範例結果/);
  assert.match(app, /example\.com 的真實檢測/);
  // security stays behind the share unlock, same as a real result
  assert.match(app, /sampleLocked: "分享即看"/);
});

test("gemini-ui: no monetization link, no exaggerated time claim", () => {
  assert.ok(!html.includes("Monetization plan"));
  assert.ok(!html.includes("docs/monetization.md"));
  assert.ok(!app.includes("30 秒"));
  // v1.16.0: developer-docs (public API) entry removed, not promoted
  assert.ok(!html.includes('data-i18n="devDocs"'));
});

test("gemini-ui: categories in top nav, pie folded, AI preview", () => {
  assert.ok(html.indexOf('class="cat-nav"') < html.indexOf("<main>"));
  assert.match(html, /<details class="fold-block how-fold" id="scoring-fold">/);
  assert.ok(!/<details[^>]*id="scoring-fold"[^>]*\bopen\b/.test(html));
  assert.match(app, /一鍵給 AI 改碼，長這樣/);
  assert.ok(!html.includes("flow-steps"));
});
