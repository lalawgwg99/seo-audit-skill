// Moat items 2/4/5 (2026-12-27): per-AI-tool work orders, Taiwan
// local check, local score-history trend. Guards: formats genuinely
// differ per tool, Taiwan is heuristic + never in the SEO total,
// history stays on-device, calibration scores unchanged.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildWorkOrder, buildJobOrder, AI_TOOLS } from "../assets/work-order.js";
import { taiwanCheck } from "../src/subjects.js";
import { analyze } from "../src/audit-core.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const items = [
  { jobId: "J01", tier: "P0", title: { en: "Meta description" }, fix: { en: "Add one." },
    verify: { en: "Re-run: meta-description passes." }, effortHours: 0.5 },
  { jobId: "J02", tier: "P1", title: { en: "H1 heading" }, fix: { en: "Add H1." },
    verify: { en: "Re-run: h1 passes." }, effortHours: 0.5 },
];
const ev = () => "missing";
const opts = { siteUrl: "https://example.com/", scope: "on https://example.com/", retestTail: "RETEST-TAIL" };

test("work order formats differ per AI tool, all carry checklist + retest", () => {
  const out = Object.fromEntries(AI_TOOLS.map((t) => [t, buildWorkOrder(items, ev, { ...opts, tool: t })]));
  assert.match(out.claude, /<task>/);
  assert.match(out.claude, /test suite/);
  assert.match(out.chatgpt, /cannot access my repo/);
  assert.match(out.chatgpt, /ask me to paste it/);
  assert.match(out.cursor, /Cursor workspace/);
  assert.match(out.cursor, /@-mention/);
  assert.notEqual(out.claude, out.chatgpt);
  assert.notEqual(out.chatgpt, out.cursor);
  for (const t of AI_TOOLS) {
    assert.match(out[t], /- \[ \] J01/);
    assert.match(out[t], /- \[ \] J02/);
    assert.match(out[t], /RETEST-TAIL/);
    assert.match(out[t], /do not change visible copy meaning/i);
  }
  const single = buildJobOrder(items[0], ev, { ...opts, tool: "chatgpt" });
  assert.match(single, /J01/);
  assert.doesNotMatch(single, /J02/);
  // Unknown tool falls back to claude format, never crashes.
  assert.match(buildWorkOrder(items, ev, { ...opts, tool: "nope" }), /<task>/);
});

test("result page has AI-tool switch (single + crawl) wired to copy paths", () => {
  for (const page of ["index.html", "zh/index.html"]) {
    const html = read(page);
    assert.equal((html.match(/data-ai-tool-switch/g) || []).length, 2, page);
    assert.match(html, /id="trend-block"/);
  }
  const app = read("assets/app.js");
  assert.match(app, /buildWorkOrder\(items/);
  assert.match(app, /buildJobOrder\(c/);
  assert.match(app, /site-health:ai-tool/);
});

const TW_GOOD = `<html lang="zh-Hant"><head>
<meta property="og:image" content="https://shop.example.tw/og.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<style>body{font-family:"Noto Sans TC",sans-serif}</style></head>
<body>${"台灣在地商家網站健檢測試內容說明文字".repeat(4)}
<a href="https://lin.ee/abc123">LINE</a><a href="tel:+886912345678">電話</a></body></html>`;

test("taiwan check: good TW page scores high, heuristic note present", () => {
  const r = taiwanCheck(TW_GOOD, { finalUrl: "https://shop.example.tw/", ogImageProbe: true });
  assert.equal(r.score, 100);
  assert.match(r.note.zh, /不併入 SEO 總分/);
  assert.match(r.note.zh, /LINE 實際預覽與快取未模擬/);
  assert.match(r.note.en, /not part of the SEO total/);
});

test("taiwan check: missing og:image fails, unreachable og:image fails, unprobed not penalised", () => {
  const noOg = taiwanCheck(TW_GOOD.replace(/<meta property="og:image"[^>]*>/, ""), { finalUrl: "https://x.tw/" });
  assert.equal(noOg.checks.find((c) => c.id === "tw-line-share").status, "fail");
  const dead = taiwanCheck(TW_GOOD, { finalUrl: "https://x.tw/", ogImageProbe: false });
  assert.equal(dead.checks.find((c) => c.id === "tw-line-share").status, "fail");
  const unprobed = taiwanCheck(TW_GOOD, { finalUrl: "https://x.tw/" });
  const line = unprobed.checks.find((c) => c.id === "tw-line-share");
  assert.equal(line.status, "pass");
  assert.match(line.evidence.zh, /不扣分/);
  const relative = taiwanCheck(TW_GOOD.replace("https://shop.example.tw/og.png", "/og.png"),
    { finalUrl: "https://x.tw/", ogImageProbe: true });
  assert.equal(relative.checks.find((c) => c.id === "tw-line-share").status, "warn");
});

test("taiwan check: non-Chinese page is not judged on Taiwan targeting", () => {
  const en = `<html lang="en"><head><title>Shop</title></head><body><h1>Hello</h1><p>English only store page with plenty of words about products and shipping.</p></body></html>`;
  const r = taiwanCheck(en, { finalUrl: "https://example.com/" });
  for (const id of ["tw-lang", "tw-font", "tw-contact"]) {
    assert.equal(r.checks.find((c) => c.id === id).status, "unknown", id);
  }
  // Only the LINE share image is scored there (missing = fail).
  assert.equal(r.score, 0);
});

test("taiwan subject wired into analyze, private mode skips, SEO total unchanged", () => {
  const ctx = { url: "https://shop.example.tw/", finalUrl: "https://shop.example.tw/", status: 200 };
  const r = analyze(TW_GOOD, ctx);
  assert.ok(r.taiwan && typeof r.taiwan.score === "number");
  const priv = analyze(TW_GOOD.replace("<head>", '<head><meta name="robots" content="noindex">'),
    { ...ctx, intent: "private" });
  assert.equal(priv.taiwan, null);
  // Calibration anchor: example.com-style bare page keeps SEO 48 path —
  // taiwan subject must not move the total. Compare with/without probe.
  const bare = `<!doctype html><html><head><title>Example Domain</title></head><body><h1>Example Domain</h1><p>This domain is for use in illustrative examples in documents.</p></body></html>`;
  const a = analyze(bare, { url: "https://example.com/", finalUrl: "https://example.com/", status: 200 });
  const b = analyze(bare, { url: "https://example.com/", finalUrl: "https://example.com/", status: 200, ogImageProbe: false });
  assert.equal(a.score, b.score);
});

test("history trend: localStorage only, capped, clearable, privacy note shown", () => {
  const app = read("assets/app.js");
  assert.match(app, /site-health:history:/);
  assert.match(app, /hist\.slice\(-20\)/);
  assert.match(app, /trend-clear-btn/);
  assert.match(app, /不上傳/);
  assert.match(app, /never uploaded/);
  // No network call in the trend renderer.
  const trendFn = app.slice(app.indexOf("function renderTrend"), app.indexOf('window.addEventListener("beforeprint"'));
  assert.doesNotMatch(trendFn, /fetch\(|XMLHttpRequest|sendBeacon/);
});
