import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Design rule (2026-12-21): result score + judgment sentence (most
// serious thing, what to fix first) + assumption line right below.
// The sentence logic is exercised for real by extracting judgmentLine
// from app.js; page order is locked for both languages, both modes.
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = read("assets/app.js");

function loadJudgment(lang) {
  const start = app.indexOf("function judgmentLine(");
  const end = app.indexOf("\nasync function render(report)", start);
  assert.ok(start > 0 && end > start, "judgmentLine found in app.js");
  const src = app.slice(start, end);
  return new Function("lang", `${src}\nreturn judgmentLine;`)(lang);
}
const item = (id, zh, en, impact, affectedPages) =>
  ({ id, title: { zh, en }, impact, affectedPages });

test("judgment: most serious named, fix-first named when different", () => {
  const j = loadJudgment("zh");
  const tiers = { P0: [item("a", "缺搜尋摘要", "Missing meta", 6),
                        item("b", "沒 HTTPS", "No HTTPS", 10)], P1: [], P2: [] };
  assert.equal(j(tiers),
    "最嚴重的是「沒 HTTPS」；先修「缺搜尋摘要」（影響大、工時短）——共 2 件最急項目。");
});

test("judgment: same item is both most serious and fix first", () => {
  const j = loadJudgment("zh");
  const tiers = { P0: [item("b", "沒 HTTPS", "No HTTPS", 10)], P1: [], P2: [] };
  assert.equal(j(tiers), "最嚴重的是「沒 HTTPS」，先修它——共 1 件最急項目。");
  const en = loadJudgment("en");
  assert.equal(en(tiers),
    "Most serious: \u201cNo HTTPS\u201d — fix it first (1 urgent item).");
});

test("judgment: no P0 names next item; clean site says healthy", () => {
  const j = loadJudgment("zh");
  assert.equal(j({ P0: [], P1: [item("c", "圖片沒 alt", "No alt", 3)], P2: [] }),
    "沒有最急項目；下一件先看「圖片沒 alt」。");
  assert.equal(j({ P0: [], P1: [], P2: [] }),
    "沒有要修的急件——分數健康，維持就好。");
  assert.equal(j(undefined), "沒有要修的急件——分數健康，維持就好。");
  const en = loadJudgment("en");
  assert.match(en({ P0: [], P1: [], P2: [] }), /Nothing urgent/);
});

test("judgment: crawl names most-affected issue with page count", () => {
  const j = loadJudgment("zh");
  const tiers = { P0: [item("a", "缺搜尋摘要", "Missing meta", 6, 12),
                        item("b", "沒 HTTPS", "No HTTPS", 10, 1)], P1: [], P2: [] };
  assert.equal(j(tiers, true),
    "最嚴重的是「缺搜尋摘要」（影響 12 頁），先修它——共 2 件最急項目。");
});

test("judgment + assumption line sit directly under the scores", () => {
  for (const f of ["index.html", "zh/index.html"]) {
    const html = read(f);
    // single: trio -> summary-line -> scope-tags, adjacent
    assert.match(html,
      /id="summary-line" class="summary-line"><\/p>\s*<p id="scope-tags" class="scope-tags">/, f);
    // crawl: crawl-summary -> crawl-scope-tags, adjacent
    assert.match(html,
      /id="crawl-summary" class="summary-line"><\/p>\s*<p id="crawl-scope-tags" class="scope-tags">/, f);
    assert.equal((html.match(/id="scope-tags"/g) || []).length, 1, f);
    assert.equal((html.match(/id="crawl-scope-tags"/g) || []).length, 1, f);
  }
  // assumption wording: sampling scope + static estimate, both languages
  assert.match(app, /scopeTagsSingle: "單頁檢測・被動安全檢查・設計為靜態估計"/);
  assert.match(app, /scopeTagsCrawl: \(n, total\) => `抽樣 \$\{n\}\/\$\{total\} 頁・被動安全檢查・設計為靜態估計`/);
  assert.match(app, /scopeTagsSingle: "Single page · passive security check · design is a static estimate"/);
  assert.match(app, /scopeTagsCrawl: \(n, total\) => `Sampled \$\{n\} of \$\{total\} pages · passive security check · design is a static estimate`/);
  // both render paths use the judgment sentence
  assert.match(app, /\$\("summary-line"\)\.textContent = report\.blockedByWaf[\s\S]*?: judgmentLine\(plan\?\.tiers\);/);
  assert.match(app, /\$\("crawl-summary"\)\.textContent = judgmentLine\(r\.actionPlan\?\.tiers, true\);/);
});
