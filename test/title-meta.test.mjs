import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const title = (html) => html.match(/<title>([^<]+)<\/title>/)[1];
const desc = (html) => html.match(/<meta name="description" content="([^"]+)"/)[1];

test("zh homepage title is Traditional Chinese high-intent", () => {
  const zh = read("zh/index.html");
  assert.equal(title(zh), "AuditGo 網站健檢｜貼上網址，免費檢測 SEO、設計與安全問題");
  assert.match(desc(zh), /免費網站健檢工具/);
  assert.match(zh, /og:title" content="AuditGo 網站健檢｜貼上網址，免費檢測 SEO、設計與安全問題"/);
});

test("en homepage title carries search keywords", () => {
  const en = read("index.html");
  assert.equal(title(en), "AuditGo — Free Website Health Check: SEO, Design & Security");
  assert.match(desc(en), /Free website checker/);
  assert.ok(desc(en).length <= 160);
});
