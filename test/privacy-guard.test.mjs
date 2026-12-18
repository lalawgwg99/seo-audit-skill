import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Privacy guard: the maintainer's personal name and private mailboxes
// must never appear in the public repo. The only public contact is
// mumu9988@muse.ai (maintainer-approved). Example addresses
// (example.com / a@b.co / resend onboarding) are allowed.
const root = new URL("..", import.meta.url).pathname;
const SKIP = new Set([".git", "node_modules"]);
const TEXT = /\.(md|html|js|mjs|json|txt|toml|yml|yaml|xml|css|svg)$/i;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (TEXT.test(name)) yield p;
  }
}

test("privacy: no maintainer personal name or private mailbox in repo", () => {
  const banned = ["榮" + "德", "laladoo", "@gmail.com", "萬" + "家福", "五" + "甲"];
  for (const file of walk(root)) {
    if (file.endsWith("privacy-guard.test.mjs")) continue;
    const text = readFileSync(file, "utf8");
    for (const word of banned) {
      assert.ok(!text.includes(word), `${word} leaked in ${file}`);
    }
  }
});

test("privacy: privacy page discloses proxy fallback and no email collection", () => {
  const privacy = readFileSync(join(root, "privacy.html"), "utf8");
  assert.ok(privacy.includes("allorigins.win"), "proxy fallback disclosed");
  assert.ok(privacy.includes("no email subscription feature"), "no email collection stated");
  assert.ok(privacy.includes("沒有信箱訂閱功能"), "no email collection stated (zh)");
  assert.ok(privacy.includes("mumu9988@muse.ai"), "public contact present");
});
