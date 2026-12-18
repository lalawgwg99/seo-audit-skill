import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

// v1.16.0 removed three things by maintainer decision:
// 1. Weekly email tracking entry (never switched on; backend
//    subscribe code stays dormant, no site entry or claim).
// 2. Email health small tool (removed entirely: UI, API mode,
//    CLI --email, MCP tool, engine file).
// 3. Webhook / public API promotion (site entries and claims gone;
//    the audit endpoint and CLI webhook code stay for existing users).
// This guard keeps the removed entries from creeping back onto
// public surfaces. Historical dated docs and CHANGELOG are exempt.
const root = new URL("..", import.meta.url).pathname;
const SURFACES = [
  "index.html", "zh/index.html", "guide/seo-checklist.html",
  "guide/security-headers.html", "privacy.html", "llms.txt",
  "sitemap.xml", "assets/app.js", "README.md", "README.zh-TW.md",
  "skills/seo-audit/SKILL.md", "package.json",
];
const BANNED = [
  "toolEmail", "email-form", "Email health", "信件健康",
  "toolTrack", "track-form", "Weekly tracking", "每週追蹤",
  "Email tracking", "toolApi", "Public API", "公開 API",
  "Webhook", "email_health", "--email",
  'href="api"', 'href="../api"',
];

test("removed features: no entry or claim on public surfaces", () => {
  for (const rel of SURFACES) {
    const text = readFileSync(root + rel, "utf8");
    for (const needle of BANNED) {
      assert.ok(!text.includes(needle), `${needle} back in ${rel}`);
    }
  }
});

test("removed features: email health engine and API docs page gone", () => {
  assert.ok(!existsSync(root + "src/email-health.js"));
  assert.ok(!existsSync(root + "skills/seo-audit/scripts/email-health.js"));
  assert.ok(!existsSync(root + "api.html"));
});

test("removed features: dormant backends kept, not promoted", () => {
  // Email tracking skeleton and the audit endpoint stay in the repo
  // (dormant / existing users); only promotion was removed.
  assert.ok(existsSync(root + "functions/api/subscribe.js"));
  assert.ok(existsSync(root + "src/subscribe.js"));
  assert.ok(existsSync(root + "functions/api/audit.js"));
  assert.ok(existsSync(root + "src/webhook.js"));
});
