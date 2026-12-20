import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("footer security line on every page, small, no absolute claims", () => {
  const pages = ["index.html", "zh/index.html", "privacy.html",
    ...readdirSync(new URL("../guide/", import.meta.url)).filter(f => f.endsWith(".html")).map(f => `guide/${f}`)];
  assert.equal(pages.length, 9);
  for (const p of pages) {
    const html = read(p);
    assert.match(html, /class="footer-security"/, p);
    assert.match(html, /HTTPS/, p);
    assert.match(html, /privacy/, p);
    assert.doesNotMatch(html, /銀行級|絕對安全|100% 安全/, p);
  }
  assert.match(read("zh/index.html"), /全站 HTTPS 加密連線・不儲存你輸入的網址/);
  assert.match(read("index.html"), /URLs you check are not stored/);
  assert.match(read("assets/style.css"), /\.footer-security\{font-size:12\.5px/);
  const app = read("assets/app.js");
  assert.match(app, /footerSecurity: "HTTPS everywhere/);
  assert.match(app, /footerSecurity: "全站 HTTPS 加密連線/);
});
