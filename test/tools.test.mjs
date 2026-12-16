import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreEmailHealth } from "../src/email-health.js";
import { parseSharePreview } from "../src/share-preview.js";
import { badgeSvg, badgeEmbed } from "../src/badge.js";
import { compareSites } from "../src/compare-sites.js";
import { gscOpportunities } from "../src/gsc-opportunities.js";

test("email health scoring + DKIM scope stated", () => {
  const good = scoreEmailHealth({ domain: "a.example",
    spf: "v=spf1 -all", dmarc: "v=DMARC1; p=reject",
    mx: ["10 mail.a.example"], dkim: { found: ["google"], probed: ["google"] } });
  assert.equal(good.score, 100);
  const bad = scoreEmailHealth({ domain: "a.example", spf: null,
    dmarc: "v=DMARC1; p=none", mx: [], dkim: { found: [], probed: ["google", "default"] } });
  assert.ok(bad.score < 40);
  assert.match(bad.boundary.zh, /selector/);
  assert.match(bad.checks.find((c) => c.id === "mail-dkim").evidence.zh, /看不到/);
});

test("share preview issues", () => {
  const r = parseSharePreview(`<html><head><title>${"長".repeat(70)}</title></head></html>`,
    "https://a.example/");
  const ids = r.issues.map((i) => i.id);
  assert.ok(ids.includes("share-no-image"));
  assert.ok(ids.includes("share-long-title"));
  assert.ok(ids.includes("share-no-description"));
  const ok = parseSharePreview(`<html><head><title>短標題</title>
    <meta property="og:title" content="短標題">
    <meta property="og:description" content="一句描述">
    <meta property="og:image" content="/og.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630"></head></html>`, "https://a.example/");
  assert.equal(ok.issues.length, 0);
  assert.equal(ok.preview.image, "https://a.example/og.png");
});

test("badge is static and dated", () => {
  const svg = badgeSvg({ score: 92, date: "2026-12-17" });
  assert.match(svg, /92 \/ 100 · 2026-12-17/);
  const embed = badgeEmbed({ score: 92, date: "2026-12-17",
    reportUrl: "https://seo-audit-skill.pages.dev/?url=https://a.example" });
  assert.match(embed.html, /<a href=/);
  assert.match(embed.note.zh, /靜態|不會自己更新/);
});

test("site PK verdict + catch-up fix", () => {
  const mk = (url, seo, design, security) => ({ finalUrl: url, score: seo,
    design: { score: design }, security: { score: security },
    actionPlan: { top3: [{ jobId: "J01", title: { en: "Fix X", zh: "修 X" } }] } });
  const r = compareSites(mk("https://a.example", 90, 80, 70),
    mk("https://b.example", 60, 85, 70));
  assert.equal(r.winner, "a");
  assert.equal(r.rows.find((x) => x.key === "design").winner, "b");
  assert.equal(r.catchUp.for, "b");
  assert.match(r.verdict.zh, /獲勝/);
});

test("GSC opportunities: striking distance + low CTR", () => {
  const rows = [
    { keys: ["https://a.example/x", "關鍵字"], clicks: 5, impressions: 1000, ctr: 0.005, position: 12 },
    { keys: ["https://a.example/y", "熱門"], clicks: 200, impressions: 2000, ctr: 0.1, position: 2 },
    { keys: ["https://a.example/z", "冷門"], clicks: 0, impressions: 10, ctr: 0, position: 30 },
    { keys: ["https://a.example/w", "有曝光沒點擊"], clicks: 3, impressions: 900, ctr: 0.003, position: 5 },
  ];
  const r = gscOpportunities(rows);
  assert.equal(r.strikingDistance.length, 1);
  assert.equal(r.strikingDistance[0].query, "關鍵字");
  assert.ok(r.lowCtr.length >= 1);
});

import { analyzeCopy } from "../src/copy-check.js";
test("copy check: buzzwords and stock patterns are marked with fixes", () => {
  const r = analyzeCopy("我們全方位賦能，打造無縫卓越體驗，不僅快速更強大。值得注意的是，這是領先方案。");
  assert.ok(r.count >= 7, `count ${r.count}`);
  assert.equal(r.level, "heavy");
  assert.ok(r.marks.every((m) => m.suggestion.zh && m.suggestion.en));
});
test("copy check: plain text gets zero marks", () => {
  const r = analyzeCopy("貼上網址就檢測。告訴你哪裡有問題、先修哪件，每件附證據。");
  assert.equal(r.count, 0); assert.equal(r.level, "clean");
});
test("copy check: long sentence detected", () => {
  const r = analyzeCopy("這是一個" + "很長".repeat(40) + "的句子。");
  assert.ok(r.marks.some((m) => m.type === "long"));
});
