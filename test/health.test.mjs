import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/audit-core.js";
import { enrichReport, mergeRenderedMetrics } from "../src/health.js";
import { contrastRatio, staticDesignSignals, analyzeRenderedMetrics, designScore } from "../src/design-signals.js";
import { classifySite, detectTracking, trafficReadiness, monetizationPlan } from "../src/site-type.js";
import { buildActionPlan } from "../src/priority.js";

const toolHtml = `<!doctype html><html lang="zh-Hant"><head>
<title>薪資試算工具｜勞保健保一次算清楚給你看</title>
<meta name="description" content="輸入月薪馬上試算勞保、健保、勞退扣多少，實拿薪資多少，附公式說明與級距對照，免費使用不用註冊。">
<link rel="canonical" href="https://example.com/tool">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta property="og:title" content="薪資試算"><meta property="og:description" content="試算">
<meta property="og:image" content="https://example.com/og.png">
<script src="https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ"></script>
<style>body{font-size:16px;line-height:1.6;color:#111;background:#fff}
button{min-height:48px} @media (max-width:640px){body{font-size:16px}}</style>
</head><body><header><nav><a href="/">首頁</a></nav></header>
<main><h1>薪資試算工具</h1><p>${"輸入月薪就能算出實拿多少，公式公開透明。".repeat(30)}</p>
<label>月薪 <input type="number"></label><button>開始計算</button>
${"<a href='/x'>相關工具</a>".repeat(6)}</main>
<footer><a href="/privacy">隱私權政策</a> 本站含分潤連結</footer></body></html>`;

const ctx = {
  url: "https://example.com/tool", finalUrl: "https://example.com/tool",
  status: 200, redirectCount: 0, loadMs: 400, htmlBytes: 40_000,
  robotsTxt: { found: true, hasSitemapRef: true, text: "User-agent: *\nAllow: /\n" },
  llmsTxt: { found: false },
  sitemap: { found: true, url: "https://example.com/sitemap.xml" },
};

test("contrastRatio matches WCAG reference values", () => {
  assert.equal(contrastRatio("#000000", "#ffffff"), 21);
  assert.equal(contrastRatio("#fff", "#fff"), 1);
  assert.ok(contrastRatio("rgb(119,119,119)", "#ffffff") < 4.5);
  assert.equal(contrastRatio("rgba(0,0,0,0.5)", "#ffffff"), null);
  assert.ok(contrastRatio("red", "#ffffff") > 3); // named colors supported
  assert.equal(contrastRatio("not-a-color", "#ffffff"), null);
});

test("static design signals: good page passes hard checks, labelled static", () => {
  const checks = staticDesignSignals(toolHtml, []);
  const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
  assert.equal(byId["d-font-size"].status, "pass");
  assert.equal(byId["d-responsive"].status, "pass");
  assert.equal(byId["d-first-screen"].status, "pass");
  assert.ok(checks.every((c) => c.source === "static"));
  assert.ok(designScore(checks) >= 70);
});

test("static design signals: tiny font, fixed width, no media query are caught", () => {
  const bad = `<html><head><meta name="viewport" content="width=device-width">
    <style>body{font-size:11px;line-height:1.1}.wrap{width:1200px}button{height:28px}</style></head>
    <body><div class="wrap"><p>hi</p><button>go</button></div></body></html>`;
  const byId = Object.fromEntries(staticDesignSignals(bad, []).map((c) => [c.id, c]));
  assert.equal(byId["d-font-size"].status, "fail");
  assert.equal(byId["d-overflow-risk"].status, "warn");
  assert.equal(byId["d-responsive"].status, "warn");
  assert.equal(byId["d-touch-css"].status, "fail");
});

test("style-only findings never enter the design score", () => {
  const checks = [
    { id: "a", styleOnly: false, status: "pass" },
    { id: "b", styleOnly: true, status: "fail" },
    { id: "c", styleOnly: false, status: "unknown" },
  ];
  assert.equal(designScore(checks), 100);
  assert.equal(designScore([{ id: "x", styleOnly: true, status: "fail" }]), null);
});

test("rendered metrics: overflow and small touch targets fail with evidence", () => {
  const checks = analyzeRenderedMetrics({
    url: "https://example.com", viewports: [
      { width: 390, height: 844, overflowX: 120, smallTextRatio: 0.4, lineHeightBad: 2,
        contrastBad: 3, contrastWorst: 2.1, touchSmall: [{ selector: "a.nav", w: 30, h: 24 }],
        boxNestingMax: 2, firstScreen: { h1Visible: true, ctaVisible: false, navHeightRatio: 0.1 } },
      { width: 1440, height: 900, overflowX: 0, smallTextRatio: 0.05, lineHeightBad: 0,
        contrastBad: 0, contrastWorst: null, touchSmall: [], boxNestingMax: 2,
        firstScreen: { h1Visible: true, ctaVisible: true, navHeightRatio: 0.08 } },
    ],
  });
  const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
  assert.equal(byId["r-overflow"].status, "fail");
  assert.match(byId["r-overflow"].evidence, /120/);
  assert.equal(byId["r-touch"].status, "fail");
  assert.ok(checks.every((c) => c.source === "rendered"));
});

test("site type classification: tool, divination, commerce", () => {
  assert.equal(classifySite(toolHtml).type, "tool");
  assert.equal(classifySite("<html><head><title>塔羅占卜</title></head><body><h1>每日塔羅運勢</h1><p>抽牌看運勢與命書</p></body></html>").type, "divination");
  assert.equal(classifySite("<html><head><title>冷氣價格比較</title></head><body><h1>變頻冷氣型號與價格</h1><p>NT$ 32,900 立即購買 加入購物車</p></body></html>").type, "commerce");
});

test("tracking detection and traffic readiness", () => {
  const tracking = detectTracking(toolHtml);
  assert.equal(tracking.ga4, true);
  assert.equal(tracking.hasPrivacy, true);
  assert.equal(tracking.hasDisclosure, true);
  const report = analyze(toolHtml, ctx);
  const readiness = trafficReadiness(report, tracking);
  assert.ok(readiness.score >= 80, `readiness ${readiness.score}`);
});

test("monetization gate blocks low scores, opens for healthy tool site", () => {
  const healthy = enrichReport(analyze(toolHtml, ctx), toolHtml);
  assert.equal(healthy.monetization.gate.pass, true);
  assert.ok(healthy.monetization.paths.length >= 2);
  assert.ok(healthy.monetization.paths.some((p) => /結果|result/i.test(p.placement.zh + p.placement.en)));

  const brokenHtml = "<html><body>hi</body></html>";
  const broken = enrichReport(analyze(brokenHtml, {
    url: "http://example.com/", finalUrl: "http://example.com/", status: 200,
    robotsTxt: { found: false }, sitemap: { found: false },
  }), brokenHtml);
  assert.equal(broken.monetization.gate.pass, false);
  assert.equal(broken.monetization.paths.length, 0);
  assert.ok(broken.monetization.prerequisites.length >= 1);
});

test("action plan: P0 first, top3, verdict levels", () => {
  const brokenHtml = "<html><body>hi</body></html>";
  const broken = enrichReport(analyze(brokenHtml, {
    url: "http://example.com/", finalUrl: "http://example.com/", status: 200,
    robotsTxt: { found: false }, sitemap: { found: false },
  }), brokenHtml);
  assert.equal(broken.actionPlan.verdict.level, "stop-bleeding");
  assert.ok(broken.actionPlan.tiers.P0.length >= 1);
  assert.equal(broken.actionPlan.top3[0].tier, "P0");
  assert.ok(broken.actionPlan.top3.every((i) => i.effortHours > 0 && i.verify.zh && i.verify.en));

  const healthy = enrichReport(analyze(toolHtml, ctx), toolHtml);
  assert.ok(["keep-investing", "fix-first"].includes(healthy.actionPlan.verdict.level));
  // style items never above P2
  for (const tier of ["P0", "P1"]) {
    assert.ok(healthy.actionPlan.tiers[tier].every((i) => i.source !== "style"));
  }
});

test("mergeRenderedMetrics recomputes plan without touching SEO score", () => {
  const base = enrichReport(analyze(toolHtml, ctx), toolHtml);
  const merged = mergeRenderedMetrics(base, {
    kind: "design-deep-metrics", url: ctx.finalUrl, viewports: [
      { width: 390, height: 844, overflowX: 200, smallTextRatio: 0, lineHeightBad: 0,
        contrastBad: 0, touchSmall: [], boxNestingMax: 1,
        firstScreen: { h1Visible: true, ctaVisible: true, navHeightRatio: 0.1 } },
    ],
  });
  assert.equal(merged.score, base.score);
  assert.equal(merged.design.mode, "rendered+static");
  assert.ok(merged.actionPlan.tiers.P0.some((i) => i.id === "r-overflow"));
});

test("buildActionPlan handles WAF-blocked report", () => {
  const report = analyze(toolHtml, { ...ctx, status: 403 });
  const plan = buildActionPlan({ report, designChecks: [] });
  assert.equal(plan.verdict.level, "blocked");
});
