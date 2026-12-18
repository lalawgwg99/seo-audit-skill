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
button{min-height:48px} @media (max-width:640px){body{font-size:16px}} @media (max-width:1024px){body{font-size:16px}}</style>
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
  assert.match(byId["r-overflow"].evidence.zh, /120/);
  assert.match(byId["r-overflow"].evidence.en, /overflows by 120px/);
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

// --- 2026-12-16 false-positive fixes (own-site audit findings) ---

test("tracking: GA4 injected from same-origin JS bundle is detected with source", () => {
  const html = `<html><head><title>旅期指數</title><script src="/assets/app.abc.js"></script></head><body><h1>東京</h1></body></html>`;
  assert.equal(detectTracking(html).ga4, false); // HTML alone: not visible
  const tracking = detectTracking(html, [
    { url: "https://example.com/assets/app.abc.js", text: "const id='G-ABC123XYZ';load('https://www.googletagmanager.com/gtag/js?id='+id)" },
  ]);
  assert.equal(tracking.ga4, true);
  assert.equal(tracking.scriptsScanned, 1);
  assert.ok(tracking.evidence.some((e) => e.includes("G-ABC123XYZ") && e.includes("/assets/app.abc.js")));
  // cross-origin loader domains in HTML tags still count
  assert.equal(detectTracking(`<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>`).adsense, true);
  assert.equal(detectTracking(`<script src="https://www.googletagmanager.com/gtm.js?id=GTM-XXXX"></script>`).gtm, true);
});

test("site type: travel classification with monetization paths", () => {
  const travelHtml = `<html><head><title>日韓旅期指數</title></head><body>
    <h1>東京，什麼時候去最划算</h1>
    <p>日本韓國旅遊月曆：機票、訂房、飯店價格與自由行行程、景點人潮一次看，附 eSIM 建議。</p>
    </body></html>`;
  const cls = classifySite(travelHtml, "https://example.com/");
  assert.equal(cls.type, "travel");
  const plan = monetizationPlan({
    report: { score: 95, caps: [], checks: [{ id: "title", status: "pass" }, { id: "h1", status: "pass" }] },
    siteType: cls, tracking: { hasDisclosure: true, hasPrivacy: true }, designChecks: [],
  });
  assert.equal(plan.gate.pass, true);
  assert.ok(plan.paths.some((p) => p.id === "travel-booking-tickets"));
  assert.ok(plan.paths.some((p) => /eSIM/.test(p.title.zh + p.title.en)));
  // a calculator that merely mentions Japan stays a tool
  const calcHtml = `<html><head><title>匯率試算工具</title></head><body><h1>日幣匯率試算</h1>
    <p>去日本旅遊前先算匯率。</p><label>金額 <input type="number"></label><button>開始計算</button></body></html>`;
  assert.equal(classifySite(calcHtml).type, "tool");
});

test("site type: audit tool with input+button outranks long paragraphs", () => {
  const longP = `<p>${"這是一段很長的說明文字，解釋分數怎麼計算、每一項檢查的證據在哪裡、為什麼這樣設計。".repeat(3)}</p>`;
  const selfHtml = `<html><head><title>Site Health Check — what to fix first</title></head><body>
    <h1>先改哪裡最有用？</h1><p>貼上網址開始檢測，得到 SEO 分數與施工單。</p>
    <form><label>網站網址 <input type="url" placeholder="https://example.com"></label>
    <button>開始檢測</button></form>${longP.repeat(8)}</body></html>`;
  const cls = classifySite(selfHtml, "https://seo-audit-skill.pages.dev/");
  assert.equal(cls.type, "tool", JSON.stringify(cls));
});

test("overflow: table scroll container downgrades fixed width to info hint", () => {
  const tableHtml = `<html><head><style>
    .overflow-x-auto{overflow-x:auto}.min-w-\\[520px\\]{min-width:520px}
    body{font-size:16px}</style></head><body>
    <div class="overflow-x-auto"><table class="min-w-[520px]"><tr><td>x</td></tr></table></div>
    </body></html>`;
  const byId = Object.fromEntries(staticDesignSignals(tableHtml, []).map((c) => [c.id, c]));
  assert.equal(byId["d-overflow-risk"].status, "info");
  assert.match(byId["d-overflow-risk"].evidence.zh, /橫滑容器/);
  assert.match(byId["d-overflow-risk"].evidence.zh, /390px 渲染確認/);
  // info items never enter the action plan
  const plan = buildActionPlan({ report: { score: 95, checks: [] }, designChecks: [byId["d-overflow-risk"]] });
  assert.equal(plan.totalItems, 0);
  // no scroll container: plain fixed width stays a finding
  const plain = `<html><head><style>.wrap{width:1200px}</style></head><body><div class="wrap">x</div></body></html>`;
  const plainById = Object.fromEntries(staticDesignSignals(plain, []).map((c) => [c.id, c]));
  assert.equal(plainById["d-overflow-risk"].status, "warn");
  assert.match(plainById["d-overflow-risk"].evidence.zh, /未發現.*橫滑容器/);
});

test("contrast: brand button color is hint-only, non-brand low contrast still fails", () => {
  const html = `<html><head><style>
    .line-btn{color:#fff;background:#06C755}
    .rv-badge.miss{color:#ffffff;background:#9db8a4}
    body{font-size:16px;color:#111;background:#fff}</style></head>
    <body><a class="line-btn">LINE</a><span class="rv-badge miss">x</span></body></html>`;
  const byId = Object.fromEntries(staticDesignSignals(html, []).map((c) => [c.id, c]));
  const check = byId["d-contrast-static"];
  assert.equal(check.status, "fail"); // badge pair still counts
  assert.match(check.evidence.zh, /品牌色/);
  assert.match(check.evidence.zh, /LINE/);
  assert.match(check.evidence.zh, /rv-badge/);
  // brand-only low contrast: info, excluded from score and plan
  const brandOnly = `<html><head><style>.line-btn{color:#fff;background:#06C755}
    body{font-size:16px;color:#111;background:#fff}</style></head><body><a class="line-btn">LINE</a></body></html>`;
  const brandCheck = Object.fromEntries(staticDesignSignals(brandOnly, []).map((c) => [c.id, c]))["d-contrast-static"];
  assert.equal(brandCheck.status, "info");
  assert.match(brandCheck.evidence.zh, /改色傷辨識度/);
});

test("scope: report states single-page scope and affiliate zero is page-scoped", () => {
  const report = enrichReport(analyze(toolHtml, ctx), toolHtml);
  assert.equal(report.scope.singlePage, true);
  assert.match(report.scope.note.zh, /只看這一頁/);
  assert.match(report.scope.note.en, /this page only/i);
  const noAffiliate = detectTracking("<html><body><a href='/about'>about</a></body></html>");
  assert.equal(noAffiliate.affiliateLinks, 0);
  assert.ok(noAffiliate.evidence.some((e) => /本頁未偵測到分潤連結，其他頁可能有/.test(e)));
  assert.match(noAffiliate.scopeNote.zh, /≠ 全站沒有/);
});

test("tracking: Cloudflare Web Analytics beacon counts as measurement", () => {
  const html = `<html><head><title>x</title></head><body><h1>x</h1>
    <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"abc"}'></script>
    </body></html>`;
  const tracking = detectTracking(html);
  assert.equal(tracking.cloudflareAnalytics, true);
  const readiness = trafficReadiness({ checks: [] }, tracking);
  const item = readiness.items.find((i) => i.id === "tracking");
  assert.equal(item.status, "pass");
  assert.match(item.evidence.en, /Cloudflare Web Analytics/);
  assert.match(item.evidence.zh, /已裝流量分析/);
});

test("evidence is bilingual: English evidence carries no Chinese prose", () => {
  const checks = staticDesignSignals(toolHtml, []);
  assert.ok(checks.length >= 9);
  for (const c of checks) {
    assert.equal(typeof c.evidence.en, "string", c.id);
    assert.equal(typeof c.evidence.zh, "string", c.id);
    assert.equal(c.evidenceText, c.evidence.zh, c.id);
    // Quoted page text (headlines, button labels) may be Chinese; our own
    // English prose around it must not contain CJK characters.
    const prose = c.evidence.en.replace(/"[^"]*"/g, '""');
    assert.doesNotMatch(prose, /[\u4e00-\u9fff]/, `${c.id}: ${c.evidence.en}`);
  }
  const rendered = analyzeRenderedMetrics({
    viewports: [{ width: 390, height: 844, screenshot: "mobile-390.png", overflowX: 0,
      smallTextRatio: 0.05, bodyFontSize: 16, lineHeightBad: 0, contrastBad: 0,
      contrastWorst: null, touchSmall: [], boxNestingMax: 1,
      firstScreen: { h1Visible: true, ctaVisible: true, navHeightRatio: 0.1 } }],
  });
  for (const c of rendered) {
    assert.doesNotMatch(c.evidence.en, /[\u4e00-\u9fff]/, `${c.id}: ${c.evidence.en}`);
  }
});

test("WAF-blocked UI says cannot-audit in plain language, not an error", async () => {
  const { readFile } = await import("node:fs/promises");
  const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
  assert.match(app, /無法檢測：被網站防護擋下了/);
  assert.match(app, /Cannot audit: blocked by the site's protection/);
  assert.match(app, /這不是你的網站有問題/);
  const plan = buildActionPlan({ report: { score: null, blockedByWaf: true, checks: [] }, designChecks: [] });
  assert.equal(plan.verdict.level, "blocked");
});

test("report charts and flow diagram are present with bilingual labels", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
  assert.match(html, /ai-preview/);
  assert.match(html, /summary-chart/);
  assert.match(html, /plan-chart/);
  assert.match(app, /chartPlan/);
  assert.match(app, /施工單分佈/);
  assert.match(app, /gate-icon/);
});

test("touch CSS: percentage height overlay is not judged as tiny", () => {
  const html = `<html><head><style>
    .row input{position:absolute;inset:0;width:100%;height:100%}
    button{min-height:48px} body{font-size:16px}</style></head>
    <body><label class="row"><input type="checkbox">x</label><button>go</button></body></html>`;
  const byId = Object.fromEntries(staticDesignSignals(html, []).map((c) => [c.id, c]));
  assert.equal(byId["d-touch-css"].status, "pass");
});
