import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { evaluateReport, formatSummary } from "../src/github-action.js";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

test("github action: score below threshold fails, at threshold passes", () => {
  const low = evaluateReport({ score: 79, caps: [] }, { minScore: 80 });
  assert.equal(low.ok, false);
  assert.match(low.reasons.join(" "), /79/);
  const ok = evaluateReport({ score: 80, caps: [] }, { minScore: 80 });
  assert.equal(ok.ok, true);
});

test("github action: fatal cap fails even with a passing score, unless opted out", () => {
  const report = { score: 95, caps: [{ limit: 30, reason: "noindex" }] };
  assert.equal(evaluateReport(report, { minScore: 80 }).ok, false);
  assert.equal(evaluateReport(report, { minScore: 80, failOnFatalCap: false }).ok, true);
});

test("github action: missing score never passes silently", () => {
  const r = evaluateReport({}, { minScore: 80 });
  assert.equal(r.ok, false);
  assert.equal(r.score, null);
});

test("github action: summary states score, threshold and caps in plain words", () => {
  const s = formatSummary(
    { score: 48, caps: [{ limit: 30, reason: "noindex" }], finalUrl: "https://example.com/" },
    { minScore: 80 },
  );
  assert.match(s, /48\/100/);
  assert.match(s, /80/);
  assert.match(s, /noindex/);
  assert.match(s, /example\.com/);
});

test("action.yml is a marketplace-ready composite action wired to the runner", () => {
  assert.ok(existsSync(new URL("action.yml", root)), "action.yml must exist at repo root");
  const yml = read("action.yml");
  assert.match(yml, /^name:/m);
  assert.match(yml, /^description:/m);
  assert.match(yml, /branding:/);
  assert.match(yml, /using:\s*["']?composite/);
  assert.match(yml, /bin\/action-run\.mjs/);
  for (const input of ["url:", "min-score:", "lang:", "fail-on-fatal-cap:"]) {
    assert.ok(yml.includes(input), `missing input ${input}`);
  }
  for (const output of ["score:", "report-path:"]) {
    assert.ok(yml.includes(output), `missing output ${output}`);
  }
});

test("embed widget: self-contained, opens the checker with attribution, no innerHTML", () => {
  assert.ok(existsSync(new URL("assets/embed.js", root)), "assets/embed.js must exist");
  const js = read("assets/embed.js");
  assert.match(js, /audit\.taicalc\.com/);
  assert.match(js, /utm_source/);
  assert.match(js, /utm_medium["']\s*,\s*["']embed/);
  assert.ok(!js.includes("innerHTML"), "widget must build DOM without innerHTML");
  assert.ok(!/eval\(|document\.write/.test(js));
  // Partner ref is sanitised before it reaches the URL.
  assert.match(js, /replace\(\/\[\^a-zA-Z0-9._-\]\/g/);
});

test("site offers the embed snippet in the developer zone (en + zh)", () => {
  for (const page of ["index.html", "zh/index.html"]) {
    const html = read(page);
    assert.ok(html.includes("assets/embed.js"), `${page} must show the embed snippet`);
    assert.ok(html.includes("data-auditgo-embed"), `${page} snippet needs the mount marker`);
  }
});

test("READMEs document the action and the embed widget", () => {
  const en = read("README.md");
  const zh = read("README.zh-TW.md");
  assert.match(en, /uses:\s*lalawgwg99\/seo-audit-skill@/);
  assert.match(en, /embed\.js/);
  assert.match(zh, /uses:\s*lalawgwg99\/seo-audit-skill@/);
  assert.match(zh, /embed\.js/);
});
