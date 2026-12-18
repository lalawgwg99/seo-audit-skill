import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Sample numbers must match the live checker (verified 2026-12-17 via
// /api/audit?url=https://example.com): SEO 48, design 75, security 70,
// traffic readiness 10. When scoring changes, re-measure and update
// every surface together — README (en/zh), home sample card, share card.
const SAMPLE = { seo: 48, design: 75, security: 70, traffic: 10 };
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const readmeEn = read("../README.md");
const readmeZh = read("../README.zh-TW.md");
const html = read("../index.html");

test("sample numbers: READMEs carry current example.com scores, no stale 55/70", () => {
  assert.ok(readmeEn.includes(`example.com scored ${SAMPLE.seo}/100`));
  assert.ok(readmeEn.includes(`SEO ${SAMPLE.seo}, design ${SAMPLE.design}, security`));
  assert.ok(readmeEn.includes(`traffic readiness ${SAMPLE.traffic}`));
  assert.ok(readmeEn.includes(`scores **${SAMPLE.seo}/100**`));
  assert.ok(readmeZh.includes(`example.com 得分 ${SAMPLE.seo}/100`));
  assert.ok(readmeZh.includes(`SEO ${SAMPLE.seo}、設計 ${SAMPLE.design}、安全 ${SAMPLE.security}`));
  assert.ok(readmeZh.includes(`流量承接 ${SAMPLE.traffic}`));
  assert.ok(readmeZh.includes(`得 **${SAMPLE.seo}/100**`));
  for (const doc of [readmeEn, readmeZh]) {
    assert.ok(!doc.includes("55/100"), "stale 55/100 sample score");
    assert.ok(!/SEO 55|設計 70|design 70/.test(doc), "stale sample score");
    assert.ok(!doc.includes("web-1440-health.png"), "stale dark home screenshot");
  }
});

test("sample numbers: home sample card matches measured scores", () => {
  assert.match(html, new RegExp(`sample-num num-fail">${SAMPLE.seo}<`));
  assert.match(html, new RegExp(`sample-num num-warn">${SAMPLE.design}<`));
});
