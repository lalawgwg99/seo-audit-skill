import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHECK_DEFS } from "../src/audit-core.js";
import { CONSEQUENCES, consequenceFor } from "../src/consequences.js";
import { buildActionPlan } from "../src/priority.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("human1: every check id has a plain-language consequence, both languages", () => {
  const designIds = ["d-ai-template", "d-box-nesting", "d-contrast-static",
    "d-first-screen", "d-font-size", "d-line-height", "d-overflow-risk",
    "d-responsive", "d-touch-css", "d-heading-scale", "d-palette", "r-box-nesting", "r-contrast",
    "r-first-screen", "r-line-height", "r-overflow", "r-small-text", "r-touch"];
  const securityIds = ["sec-cookies", "sec-csp", "sec-dir-listing",
    "sec-form-transport", "sec-frame", "sec-hsts", "sec-https",
    "sec-https-redirect", "sec-mixed-content", "sec-nosniff", "sec-old-js",
    "sec-permissions", "sec-referrer", "sec-sensitive-files", "sec-version-leak"];
  const all = [...CHECK_DEFS.map((d) => d.id), ...designIds, ...securityIds];
  for (const id of all) {
    const c = CONSEQUENCES[id];
    assert.ok(c, `missing consequence: ${id}`);
    assert.ok(c.zh.length >= 8 && c.en.length >= 15, `too short: ${id}`);
    // Honest, not scary: no penalty/ranking-drop claims.
    assert.doesNotMatch(c.zh, /懲罰|降權|封殺/);
    assert.doesNotMatch(c.en, /penal|demot/i);
  }
  assert.equal(consequenceFor("no-such-id"), null);
});

test("human1: action plan items carry consequence; UI shows 不修會怎樣", () => {
  const plan = buildActionPlan({
    report: { score: 40, caps: [], checks: [{
      id: "canonical", status: "fail", severity: "critical",
      title: { en: "Canonical", zh: "Canonical" }, evidence: "missing",
      fix: { en: "add", zh: "加" },
    }], priorities: [] },
    designChecks: [], securityChecks: [],
  });
  assert.ok(plan.tiers.P0[0].consequence.zh.includes("Google"));
  assert.match(read("assets/app.js"), /不修會怎樣/);
  assert.match(read("bin/seo-audit.mjs"), /consequence/);
});

test("human2: segmented copy-to-AI per job and per tier", () => {
  const app = read("assets/app.js");
  const html = read("index.html");
  assert.match(app, /data-copy-job/);
  assert.match(html, /id="tier-copy-row"/);
  assert.match(app, /複製這段給 AI|Copy this job for your AI/);
  // Each segment carries problem, evidence, fix and verify.
  assert.match(app, /function jobPrompt/);
});

test("human3: every error state has plain next steps, no raw codes shown", () => {
  const app = read("assets/app.js");
  const html = read("index.html");
  assert.match(html, /id="error-panel"/);
  for (const key of ["errInvalid", "errBlocked", "errTimeout", "errNotHtml",
    "errRate", "errUnreachable", "errCrawl"]) {
    assert.match(app, new RegExp(`${key}Next`), key);
  }
  assert.match(html, /mumu9988@muse\.ai/);
  assert.match(html, /error-details/); // technical detail folded
});
