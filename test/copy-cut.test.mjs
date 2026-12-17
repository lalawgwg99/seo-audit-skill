import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");

test("copy cut: no kicker, no pie explainer, miss list folded", () => {
  assert.ok(!html.includes('class="kicker"'));
  assert.ok(!app.includes("contribNote"));
  assert.ok(!app.includes("圓餅就是完整的"));
  assert.match(html, /<details class="fold-block how-fold">\s*<summary data-i18n="missTitle">/);
  // dimension names appear once per row, not again in a pie legend
  assert.ok(!app.includes('class="weight-legend">${report.dimensions'));
});

test("copy cut: honesty labels stay, shortest form", () => {
  assert.match(app, /設計分是程式估計，非實測/);
  assert.match(app, /Design score is a code estimate, not a render/);
  assert.match(app, /抽樣 \$\{n\}\/\$\{total\} 頁・被動安全檢查・設計為靜態估計/);
  assert.match(app, /只看公開回應。不是滲透測試。/);
  assert.match(app, /Public responses only\. Not a penetration test\./);
});
