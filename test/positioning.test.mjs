import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const html = read("../index.html"), zh = read("../zh/index.html"), app = read("../assets/app.js");

test("positioning: one line on home page, en and zh, static matches i18n", () => {
  assert.match(app, /每件附證據，施工單複製給 AI 修/);
  assert.match(zh, /每件附證據，施工單複製給 AI 修/);
  assert.match(app, /every issue with evidence, copy the fix list to your AI/);
  assert.match(html, /every issue with evidence, copy the fix list to your AI/);
  assert.match(app, /不嚇人、不賣課/);
  assert.match(zh, /不嚇人、不賣課/);
  assert.match(app, /No scare tactics/);
  assert.match(html, /No scare tactics/);
});

test("positioning: README and skill description carry the same line", () => {
  assert.match(read("../README.md"), /\*\*Paste a URL, see what to fix first\.\*\*/);
  assert.match(read("../README.zh-TW.md"), /\*\*貼上網址，看懂你的站哪裡該先修。\*\*/);
  assert.match(read("../skills/seo-audit/SKILL.md"), /description: Paste a URL, see what to fix first/);
});

test("positioning: no exaggerated claims, no GEO citation promises", () => {
  for (const t of [html, zh, app]) {
    assert.ok(!t.includes("30 秒") && !t.includes("30 seconds"));
    assert.ok(!/AI 引用率|被 AI 引用|AI visibility score/i.test(t));
  }
});
