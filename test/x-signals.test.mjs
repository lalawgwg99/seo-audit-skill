// X post signal check: draft logic, simulator maths, weight constants
// pinned to the official source + sync date, honest-labelling guards.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  X_WEIGHTS, X_WEIGHTS_SYNC, X_WEIGHTS_SOURCE,
  analyzeDraft, simulateWeights, xWeightedLength,
} from "../src/x-signals.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const byId = (r, id) => r.checks.find((c) => c.id === id);

test("weights match official param.rs values with sync date and source", () => {
  // xai-org/x-algorithm home-mixer/params/param.rs, sync 2026-12-17.
  assert.equal(X_WEIGHTS.copyLink, 20.0);
  assert.equal(X_WEIGHTS.quote, 7.0);
  assert.equal(X_WEIGHTS.reply, 5.0);
  assert.equal(X_WEIGHTS.replyMutualBoost, 15.0);
  assert.equal(X_WEIGHTS.dm, 5.0);
  assert.equal(X_WEIGHTS.follow, 4.0);
  assert.equal(X_WEIGHTS.retweet, 1.0);
  assert.equal(X_WEIGHTS.favorite, 0.708);
  assert.equal(X_WEIGHTS.openLink, 0.2);
  assert.equal(X_WEIGHTS.profileClick, 0.0);
  assert.equal(X_WEIGHTS.notInterested, -61.8);
  assert.equal(X_WEIGHTS.mute, -58.8);
  assert.equal(X_WEIGHTS.block, -31.2);
  assert.equal(X_WEIGHTS.report, -234.0);
  assert.equal(X_WEIGHTS_SYNC, "2026-12-17");
  assert.match(X_WEIGHTS_SOURCE, /xai-org\/x-algorithm/);
});

test("draft with question, list, data and link passes the big signals", () => {
  const r = analyzeDraft(
    "實測 5 款免費工具，省下 3 小時：\n- 甲工具\n- 乙工具\n- 丙工具\n完整清單在這 https://example.com/list\n你用哪一款？",
    { hasMedia: true });
  assert.equal(byId(r, "reply").status, "pass");
  assert.equal(byId(r, "copyLink").status, "pass");
  assert.equal(byId(r, "dm").status, "pass");
  assert.equal(byId(r, "media").status, "pass");
  assert.equal(byId(r, "linkContext").status, "pass");
  assert.equal(byId(r, "hook").status, "pass");
  assert.equal(r.passed, r.applicable);
});

test("opinion-only draft misses reply, copy-link, dm and media signals", () => {
  const r = analyzeDraft("今天來聊聊最近的心情，覺得人生就是這樣。");
  assert.equal(byId(r, "reply").status, "missing");
  assert.equal(byId(r, "copyLink").status, "missing");
  assert.equal(byId(r, "dm").status, "missing");
  assert.equal(byId(r, "media").status, "missing");
  assert.equal(byId(r, "hook").status, "warn");
  assert.equal(byId(r, "linkContext").status, "na");
  assert.equal(r.applicable, r.checks.length - 1); // na excluded
});

test("bare link warns on context; no link is not penalised", () => {
  const bare = analyzeDraft("https://example.com/post");
  assert.equal(byId(bare, "linkContext").status, "warn");
  const none = analyzeDraft("你用哪個工具？");
  assert.equal(byId(none, "linkContext").status, "na");
  assert.match(byId(none, "linkContext").note.zh, /不會被降權/);
});

test("weighted length: CJK counts 2, URL counts 23, 280 boundary", () => {
  assert.equal(xWeightedLength("abc"), 3);
  assert.equal(xWeightedLength("中文"), 4);
  assert.equal(xWeightedLength("https://example.com/very/long/path/here"), 23);
  assert.equal(byId(analyzeDraft("字".repeat(140)), "length").status, "pass");
  assert.equal(byId(analyzeDraft("字".repeat(141)), "length").status, "warn");
});

test("simulator maths: weight x rate per 1000, shares sum to 1", () => {
  const { rows, total } = simulateWeights({ copyLink: 2, reply: 8, favorite: 60 });
  const row = (a) => rows.find((r) => r.action === a);
  assert.equal(row("copyLink").contribution, 20 * 0.002);
  assert.equal(row("reply").contribution, 5 * 0.008);
  assert.ok(Math.abs(row("favorite").contribution - 0.708 * 0.06) < 1e-12);
  assert.ok(Math.abs(rows.reduce((s, r) => s + r.share, 0) - 1) < 1e-9);
  assert.ok(total > 0);
  // Copy-link beats likes at these rates — the teaching point.
  assert.ok(row("copyLink").contribution > row("favorite").contribution * 0.9);
  // Garbage and out-of-range input is clamped, never NaN.
  const bad = simulateWeights({ copyLink: "x", reply: -5, dm: 5000 });
  assert.equal(bad.rows.find((r) => r.action === "copyLink").count, 0);
  assert.equal(bad.rows.find((r) => r.action === "reply").count, 0);
  assert.equal(bad.rows.find((r) => r.action === "dm").count, 1000);
});

test("honest labelling is on the page in both languages", () => {
  const app = read("assets/app.js");
  const html = read("index.html") + read("zh/index.html");
  assert.match(app, /不是 X 分數，不預測觸及/);
  assert.match(app, /not an X score; predicts no reach/);
  assert.match(app, /權重乘的是預測機率、不是互動次數/);
  assert.match(app, /Weights multiply predicted probability, not counts/);
  assert.match(app, /草稿不送出/);
  assert.match(html, /xai-org\/x-algorithm/);
  assert.match(html, /2026-12-17/);
  // No reach-prediction or link-penalty claims anywhere in the tool.
  const tool = read("src/x-signals.js");
  assert.ok(!/預測觸及率|保證觸及|放連結會被降權/.test(tool + app));
});

test("tool is pure frontend: lazy import, no fetch in the module", () => {
  const app = read("assets/app.js");
  assert.ok(app.includes('import("../src/x-signals.js")'));
  assert.ok(!/^import .*x-signals/m.test(app));
  assert.ok(!/fetch\(|XMLHttpRequest/.test(read("src/x-signals.js")));
});
