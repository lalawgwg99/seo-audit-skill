import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { diffReports, formatRetest, retestInstructions } from "../src/retest.js";
import { planFixes } from "../src/autofix.js";
import { analyze } from "../src/audit-core.js";

const issue = (id, zh) => ({ id, title: { zh, en: id } });
const report = (score, issues, design = null, security = null) => ({
  score,
  design: design === null ? null : { score: design, checks: [] },
  security: security === null ? null : { score: security, checks: [] },
  checks: issues.map((i) => ({ ...i, status: "fail" })),
});

test("diffReports: fixed / still / fresh and score movement", () => {
  const before = report(48, [issue("a", "甲"), issue("b", "乙"), issue("c", "丙")], 75, 70);
  const after = report(74, [issue("b", "乙"), issue("d", "丁")], 80, 70);
  const d = diffReports(before, after);
  assert.equal(d.scores.seo.before, 48);
  assert.equal(d.scores.seo.after, 74);
  assert.equal(d.scores.seo.delta, 26);
  assert.equal(d.scores.design.delta, 5);
  assert.equal(d.scores.security.delta, 0);
  assert.deepEqual(d.fixed.map((i) => i.id), ["a", "c"]);
  assert.deepEqual(d.still.map((i) => i.id), ["b"]);
  assert.deepEqual(d.fresh.map((i) => i.id), ["d"]);
  assert.equal(d.fixedCount, 2);
  assert.equal(d.manualRemaining, 2);
});

test("diffReports: missing scores stay null, never invented", () => {
  const d = diffReports(report(null, []), report(90, []));
  assert.equal(d.scores.seo, null);
  assert.equal(d.scores.design, null);
  const text = formatRetest(d, { lang: "zh" });
  assert.ok(!text.includes("null"));
  assert.ok(text.includes("修好：0 件"));
});

test("formatRetest: plain-language before/after, both languages", () => {
  const d = diffReports(
    report(48, [issue("meta-description", "缺搜尋摘要")]),
    report(74, []));
  const zh = formatRetest(d, { lang: "zh" });
  assert.ok(zh.includes("SEO 48 → 74 (+26)"));
  assert.ok(zh.includes("修好：1 件"));
  assert.ok(zh.includes("缺搜尋摘要"));
  const en = formatRetest(d, { lang: "en" });
  assert.ok(en.includes("Fixed: 1"));
});

test("retestInstructions: honest about merge/deploy, exact command and link", () => {
  const zh = retestInstructions({ siteUrl: "https://example-shop.tw", lang: "zh" }).join("\n");
  assert.ok(zh.includes("合併"));
  assert.ok(zh.includes("--retest"));
  assert.ok(zh.includes("retest=1"));
  assert.ok(zh.includes("--retest-url"));
  const en = retestInstructions({ siteUrl: "https://example-shop.tw", lang: "en" }).join("\n");
  assert.ok(en.includes("merged + deployed"));
});

// Full loop on the fixture: audit -> autofix -> retest diff.
test("closed loop: fixture audit, autofix, retest diff shows the gain", () => {
  const SITE = "https://example-shop.tw";
  const files = new Map([["index.html",
    `<!doctype html>\n<html>\n<head><title>範例小店</title></head>\n<body>\n` +
    `<h1>範例小店</h1>\n<p>我們賣手工果醬，用台灣在地水果，小批量製作，歡迎訂購宅配到府，` +
    `也提供禮盒與企業送禮服務，歡迎來電洽詢。</p>\n<img src="images/jam.jpg">\n</body>\n</html>\n`]]);
  const ctx = { url: SITE, finalUrl: SITE, status: 200, robotsTxt: null, sitemap: null };
  const before = analyze(files.get("index.html"), ctx);
  const plan = planFixes(files, { siteUrl: SITE });
  const afterHtml = plan.changes.find((c) => c.path === "index.html")?.after;
  assert.ok(afterHtml, "autofix should change index.html");
  const after = analyze(afterHtml, ctx);
  const d = diffReports(before, after);
  assert.ok(d.scores.seo.after > d.scores.seo.before,
    `score should rise: ${d.scores.seo.before} -> ${d.scores.seo.after}`);
  assert.ok(d.fixedCount >= 3, `expected several fixed, got ${d.fixedCount}`);
  // The Organization skeleton turns entity-signals from unknown into
  // a visible warn (sameAs still to fill) — the diff must surface
  // that honestly instead of hiding it.
  assert.deepEqual(d.fresh.map((i) => i.id), ["entity-signals"]);
});

test("web: retest fold block exists on both pages, spec pack carries retest tail", () => {
  for (const page of ["index.html", "zh/index.html"]) {
    const html = readFileSync(new URL(`../${page}`, import.meta.url), "utf8");
    assert.ok(html.includes('id="retest-block"'), page);
    assert.ok(html.includes('id="retest-link-btn"'), page);
  }
  const app = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");
  assert.ok(app.includes("retestTail"));
  assert.ok(app.includes("retest=1"));
  const cli = readFileSync(new URL("../bin/autofix.mjs", import.meta.url), "utf8");
  assert.ok(cli.includes("--retest-url"));
  assert.ok(cli.includes("runRetest"));
});
