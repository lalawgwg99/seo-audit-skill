import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildActionPlan } from "../src/priority.js";
import { aggregateReports, pathPattern } from "../src/crawl.js";
import { compareReports } from "../src/compare.js";
import { parsePageSpeed, fetchPageSpeed } from "../src/pagespeed.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

function fakeReport(score, checks) {
  return {
    score, caps: [], blockedByWaf: false,
    checks, priorities: checks.filter((c) => c.status !== "pass")
      .map((c) => ({ ...c, lost: 5 })),
  };
}
const chk = (id, status, severity = "major") => ({
  id, status, severity,
  title: { en: id, zh: id }, evidence: "ev",
  fix: { en: "fix", zh: "修" },
});

test("moat1: job ids J01.. assigned in tier order, unique, in top3", () => {
  const plan = buildActionPlan({
    report: fakeReport(40, [chk("canonical", "fail", "critical"),
      chk("title", "warn", "minor"), chk("h1", "fail", "major")]),
    designChecks: [], securityChecks: [],
  });
  const all = [...plan.tiers.P0, ...plan.tiers.P1, ...plan.tiers.P2];
  assert.deepEqual(all.map((i) => i.jobId),
    all.map((_, i) => `J${String(i + 1).padStart(2, "0")}`));
  assert.equal(plan.top3[0].jobId, "J01");
  // Web + CLI surfaces carry the same ids.
  assert.match(read("assets/app.js"), /jobId/);
  assert.match(read("bin/seo-audit.mjs"), /jobId/);
});

test("moat1: impact x effort matrix chart on result pages", () => {
  const html = read("index.html");
  const app = read("assets/app.js");
  assert.match(html, /id="matrix-chart"/);
  assert.match(html, /id="crawl-matrix-chart"/);
  assert.match(app, /先修哪個最划算（圖）/);
  assert.match(app, /左上角的最划算|Top-left/);
});

test("moat2: compareReports diffs scores and issues (single page)", () => {
  const oldR = {
    kind: "single", finalUrl: "https://a.example/", score: 55,
    design: { score: 60 }, security: { score: 70 }, trafficReadiness: { score: 50 },
    checks: [chk("canonical", "fail"), chk("title", "warn"), chk("h1", "pass")],
    designChecks: undefined,
  };
  const newR = {
    kind: "single", finalUrl: "https://a.example/", score: 72,
    design: { score: 60 }, security: { score: 85 }, trafficReadiness: { score: 50 },
    checks: [chk("canonical", "pass"), chk("title", "warn"), chk("og-image", "fail")],
  };
  const d = compareReports(oldR, newR);
  assert.equal(d.scores.find((s) => s.id === "seo").delta, 17);
  assert.equal(d.scores.find((s) => s.id === "security").delta, 15);
  assert.deepEqual(d.fixed.map((i) => i.id), ["canonical"]);
  assert.deepEqual(d.newIssues.map((i) => i.id), ["og-image"]);
  assert.deepEqual(d.stillOpen.map((i) => i.id), ["title"]);
});

test("moat2: compareReports handles crawl reports; CLI --compare exists", () => {
  const oldR = { kind: "site-crawl", homeUrl: "https://a.example/", averageScore: 80,
    minScore: 60, security: { score: 90 },
    issues: [{ id: "canonical", title: { en: "c", zh: "c" }, affectedPages: 5 }] };
  const newR = { kind: "site-crawl", homeUrl: "https://a.example/", averageScore: 88,
    minScore: 70, security: { score: 90 },
    issues: [{ id: "h1", title: { en: "h", zh: "h" }, affectedPages: 2 }] };
  const d = compareReports(oldR, newR);
  assert.equal(d.scores.find((s) => s.id === "seo").delta, 8);
  assert.deepEqual(d.fixed.map((i) => i.id), ["canonical"]);
  assert.deepEqual(d.newIssues.map((i) => i.id), ["h1"]);
  assert.match(read("bin/seo-audit.mjs"), /--compare/);
});

test("moat2: web re-test diff stored on device only, honest label", () => {
  const app = read("assets/app.js");
  assert.match(app, /diff-block/);
  assert.match(app, /只存在這台裝置|only on this device/);
  assert.match(app, /已修好|Fixed since last time/);
});

test("moat3: pathPattern collapses slugs, ids and dates", () => {
  assert.equal(pathPattern("https://a.example/blog/my-first-post"), "/blog/[slug]");
  assert.equal(pathPattern("https://a.example/tools/retirement-planning"), "/tools/[slug]");
  assert.equal(pathPattern("https://a.example/2026/12/17/hello"), "/[date]/[slug]");
  assert.equal(pathPattern("https://a.example/"), "/");
  assert.equal(pathPattern("https://a.example/about"), "/about");
  assert.equal(pathPattern("https://a.example/product/12345"), "/product/[id]");
});

test("moat3: crawl aggregates template groups (fix once, N pages)", () => {
  const page = (url, score) => ({
    url, error: null,
    report: {
      score, design: { score: 80 },
      checks: [chk("canonical", "fail", "critical")],
      actionPlan: { tiers: { P0: [{
        id: "canonical", source: "seo", tier: "P0", jobId: "J01",
        title: { en: "Canonical", zh: "Canonical" }, evidence: "ev",
        fix: { en: "fix", zh: "修" }, verify: { en: "v", zh: "驗" },
        effortHours: 1, impact: 10,
      }], P1: [], P2: [] } },
      security: null,
    },
  });
  const r = aggregateReports([
    page("https://a.example/blog/post-a", 60),
    page("https://a.example/blog/post-b", 62),
    page("https://a.example/blog/post-c", 61),
    page("https://a.example/about", 90),
  ], { homeUrl: "https://a.example/", sampled: 4, totalDiscovered: 4 });
  const g = r.templateGroups.find((x) => x.pattern === "/blog/[slug]");
  assert.ok(g, "blog template group exists");
  assert.equal(g.pageCount, 3);
  assert.equal(g.issues[0].id, "canonical");
  assert.equal(g.issues[0].affectedPages, 3);
  // Merged plan job ids reassigned uniquely after dedupe.
  const items = [...r.actionPlan.tiers.P0, ...r.actionPlan.tiers.P1, ...r.actionPlan.tiers.P2];
  assert.equal(new Set(items.map((i) => i.jobId)).size, items.length);
  assert.match(read("index.html"), /id="crawl-templates"/);
  assert.match(read("assets/app.js"), /改一處修/);
});

test("moat4: print stylesheet for client PDF, no watermark, print button", () => {
  const css = read("assets/style.css");
  const html = read("index.html");
  assert.match(css, /@media print/);
  assert.match(html, /id="print-btn"/);
  assert.match(html, /id="print-head"/);
  assert.doesNotMatch(css + html, /watermark|浮水印/i);
});

test("moat5: PageSpeed parse separates lab and field data", () => {
  const psi = {
    lighthouseResult: {
      categories: { performance: { score: 0.82 } },
      audits: {
        "largest-contentful-paint": { numericValue: 2800 },
        "cumulative-layout-shift": { numericValue: 0.04 },
        "interaction-to-next-paint": { numericValue: 180 },
        "total-blocking-time": { numericValue: 120 },
        "first-contentful-paint": { numericValue: 1400 },
      },
    },
    loadingExperience: {
      overall_category: "AVERAGE",
      metrics: {
        LARGEST_CONTENTFUL_PAINT_MS: { percentile: 3100, category: "AVERAGE" },
        CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 5, category: "FAST" },
        INTERACTION_TO_NEXT_PAINT: { percentile: 210, category: "AVERAGE" },
      },
    },
  };
  const r = parsePageSpeed(psi, "mobile");
  assert.equal(r.source, "Google PageSpeed Insights");
  assert.equal(r.lab.performanceScore, 82);
  assert.equal(r.lab.lcpMs, 2800);
  assert.equal(r.lab.cls, 0.04);
  assert.equal(r.lab.inpMs, 180);
  assert.equal(r.field.lcpMs, 3100);
  assert.equal(r.field.cls, 0.05);
  assert.equal(r.field.inpMs, 210);
});

test("moat5: fetchPageSpeed without key: quota error says key needed, no fake data", async () => {
  const fakeFetch = async () => ({
    ok: false, status: 429,
    json: async () => ({ error: { message: "Quota exceeded" } }),
  });
  await assert.rejects(
    fetchPageSpeed("https://a.example/", { fetchImpl: fakeFetch }),
    /key|配額|quota/i);
  const cli = read("bin/seo-audit.mjs");
  assert.match(cli, /--pagespeed/);
  assert.match(cli, /PSI_API_KEY|PAGESPEED_API_KEY/);
});
