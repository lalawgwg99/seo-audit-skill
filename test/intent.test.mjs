import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/audit-core.js";
import { enrichReport } from "../src/health.js";
import { detectIntent, detectDesignDirection } from "../src/intent.js";
import { staticDesignSignals } from "../src/design-signals.js";

const ctx = {
  url: "https://x.example/", finalUrl: "https://x.example/", status: 200,
  redirectCount: 0, loadMs: 300,
  robotsTxt: { found: false, text: "" }, sitemap: { found: false },
  llmsTxt: { found: false },
};

const delivery = `<!doctype html><html lang="zh-Hant"><head><title>門市外送路線</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"></head><body>
<h1>門市外送路線</h1><p>王小明 0912-345-678 高雄市鳳山區中山路123號</p>
<p>李小華 0987-654-321 高雄市前鎮區一心二路45號</p>
<script>console.log(1)</script></body></html>`;

test("intent: delivery page auto-detects private, 15 public misjudgements gone", () => {
  const pub = analyze(delivery, { ...ctx, intent: "public" });
  assert.equal(pub.score, 30); // noindex cap under public standard
  assert.ok(pub.priorities.length >= 12);
  const report = enrichReport(analyze(delivery, ctx), delivery, { headers: {} });
  assert.equal(report.intent.mode, "private");
  assert.equal(report.intent.source, "auto");
  assert.equal(report.priorities.length, 0);
  assert.equal(report.growth, null);
  assert.equal(report.monetization, null);
  assert.equal(report.trafficReadiness, null);
  const planIds = ["P0", "P1", "P2"].flatMap((t) => report.actionPlan.tiers[t].map((c) => c.id));
  assert.ok(planIds.includes("pii-exposure"));
  assert.ok(planIds.some((id) => id.startsWith("sec-")));
  for (const banned of ["robots-meta", "sitemap", "og-basic", "json-ld", "canonical"]) {
    assert.ok(!planIds.includes(banned), banned);
    assert.equal(report.checks.find((c) => c.id === banned).status, "skipped");
  }
  // PII values never copied into the report
  assert.ok(!JSON.stringify(report).includes("0912"));
  assert.ok(!JSON.stringify(report).includes("中山路123"));
});

test("intent: user override wins both ways", () => {
  assert.equal(analyze(delivery, { ...ctx, intent: "public" }).intent.mode, "public");
  const shop = `<!doctype html><html lang="en"><head><title>Shop</title></head><body><h1>Shop</h1></body></html>`;
  assert.equal(analyze(shop, { ...ctx, intent: "private" }).intent.mode, "private");
  assert.equal(analyze(shop, ctx).intent.mode, "public");
});

test("intent: noindex alone without corroboration stays public", () => {
  const page = `<!doctype html><html lang="en"><head><title>Big Public Site With Everything</title>
<meta name="robots" content="noindex">
<meta property="og:title" content="x"><meta property="og:image" content="https://x.example/og.png">
<script type="application/ld+json">{"@type":"WebSite","name":"x"}</script></head>
<body><h1>Hi</h1></body></html>`;
  const d = detectIntent(page, { sitemap: { found: true } });
  assert.equal(d.suggested, "public");
});

test("design direction: dual-theme palette limit doubles, scattered still fails", () => {
  const css = Array.from({ length: 31 }, (_, i) =>
    `.c${i}{color:hsl(${i * 47 % 360} ${55 + (i % 4) * 12}% ${22 + (i % 5) * 13}%)}`).join("\n")
    + "\n@media (prefers-color-scheme: dark){body{background:#0b1020}}";
  const html = `<!doctype html><html lang="zh-Hant"><head><title>易問</title><style>${css}</style></head><body><h1>易問</h1></body></html>`;
  const dir = detectDesignDirection(html, [css]);
  assert.equal(dir.dualTheme, true);
  assert.equal(dir.confidence, "strong");
  const palette = staticDesignSignals(html, [css], { dualTheme: true })
    .find((c) => c.id === "d-palette");
  const paletteStrict = staticDesignSignals(html, [css], {})
    .find((c) => c.id === "d-palette");
  assert.notEqual(palette.status, "fail");
  assert.match(palette.evidence.zh, /雙主題/);
  assert.equal(paletteStrict.status, "fail");
});

test("design direction: dark divination ritual page not punished for being short", () => {
  const html = `<!doctype html><html lang="zh-Hant"><head><title>塔羅占卜</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{background:#0a0a14;color:#e8e4d8;font-family:serif}</style></head>
<body><h1>塔羅占卜</h1><p>靜心，抽牌。</p><button>抽牌</button></body></html>`;
  const report = analyze(html, ctx);
  assert.equal(report.designDirection.purpose, "entertainment");
  assert.equal(report.designDirection.visual, "dark-immersive");
  assert.equal(report.designDirection.confidence, "strong");
  assert.equal(report.checks.find((c) => c.id === "content-length").status, "skipped");
  assert.equal(report.checks.find((c) => c.id === "internal-links").status, "skipped");
  // forcing public turns adjustments off
  const forced = analyze(html, { ...ctx, intent: "public" });
  assert.notEqual(forced.checks.find((c) => c.id === "content-length").status, "skipped");
});

test("design direction: minimal tool page, weak signals get no adjustment", () => {
  const tool = `<!doctype html><html lang="zh-Hant"><head><title>薪資試算計算機</title>
<style>body{font-family:serif}</style></head><body><h1>薪資試算</h1>
<form><input name="salary"><button>試算</button></form></body></html>`;
  const dir = detectDesignDirection(tool, []);
  assert.equal(dir.purpose, "tool");
  assert.equal(dir.visual, "minimal-editorial");
  const plain = `<!doctype html><html lang="en"><head><title>Some page about things</title></head>
<body><h1>Hello</h1><p>Short.</p></body></html>`;
  const weak = analyze(plain, ctx);
  assert.equal(weak.designDirection.confidence, "weak");
  assert.notEqual(weak.checks.find((c) => c.id === "content-length").status, "skipped");
});

test("design direction: commerce page unchanged, no adjustments", () => {
  const shop = `<!doctype html><html lang="zh-Hant"><head><title>好物商店</title>
<meta name="description" content="精選好物，快速出貨，品質保證，歡迎選購，滿千免運，全台配送，售後服務完整，立即下單享優惠價格">
<meta property="og:title" content="好物商店"></head><body><h1>好物商店</h1>
<p>NT$1,299</p><button>加入購物車</button><button>結帳</button>
${"<a href='/p'>商品</a>".repeat(15)}</body></html>`;
  const report = analyze(shop, ctx);
  assert.equal(report.designDirection.purpose, "commerce");
  assert.equal(report.intent.mode, "public");
  assert.ok(report.checks.every((c) => c.status !== "skipped"));
});
