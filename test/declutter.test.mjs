import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../assets/style.css", import.meta.url), "utf8");
const at = (needle) => {
  const i = html.indexOf(needle);
  assert.ok(i >= 0, `missing: ${needle}`);
  return i;
};

test("declutter: input first, mode switch below the form", () => {
  assert.ok(at('id="url-input"') < at('class="mode-switch"'));
  assert.match(css, /\.lede\{display:block\}/);
  assert.match(css, /\.cat-nav\{flex-wrap:nowrap/);
});

test("declutter: matrix and diff folded by default, still reachable", () => {
  assert.match(html, /<details class="fold-block" id="matrix-block">/);
  assert.match(html, /<details class="fold-block" id="crawl-matrix-block">/);
  assert.match(html, /<details id="diff-block" class="fold-block" hidden>/);
  assert.ok(!/<details[^>]*id="(matrix-block|crawl-matrix-block|diff-block)"[^>]*\bopen\b/.test(html));
  assert.match(app, /先修哪個最划算（圖）/);
  // diff entry only appears when there is history
  assert.match(app, /if \(!compareInfo\?\.summary\) \{ box\.hidden = true; return; \}/);
});

test("declutter: developer features in one fold, none removed", () => {
  const dev = html.slice(at('class="fold-block dev-zone"'));
  for (const needle of ['id="badge-btn"', 'href="api"', "Webhook, MCP, GitHub Actions",
    "templates/github-actions", "bin/mcp-server.mjs"]) {
    assert.ok(dev.includes(needle), `dev zone missing ${needle}`);
  }
  assert.match(app, /devZone: "給開發者"/);
  // general tools stay outside the fold
  assert.ok(at('id="copy-form"') < at('class="fold-block dev-zone"'));
  assert.ok(at('id="track-form"') < at('class="fold-block dev-zone"'));
});

test("declutter: unlock panel after value, slotted after 3rd P0 item", () => {
  assert.ok(at('id="p0-block"') < at('id="unlock-panel"'));
  assert.match(app, /children\[2\]\.after\(unlockPanel\)/);
  assert.match(app, /\$\("unlock-panel"\)\.hidden = isUnlocked\(\);/);
  assert.match(app, /unlockAfterBasic/);
  // home visual is the sample diagnosis card, no example-report image
  assert.match(html, /sample-card/);
  assert.ok(!html.includes("flow-steps"));
  assert.ok(!html.includes("share-report-example"));
});
