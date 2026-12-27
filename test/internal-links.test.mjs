// Internal-link gap guards (2026-12-27): five contextual body links.
// They must live in <main> (not header/footer) with descriptive anchors,
// so the weakest guides get real in-body inbound links, not footer padding.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const mainOf = (html) => {
  const m = html.match(/<main[\s\S]*?<\/main>/);
  assert.ok(m, "page has <main>");
  return m[0];
};

const links = [
  ["guide/seo-checklist.html", "seo-common-mistakes", "買連結、交換連結農場為什麼反而扣分"],
  ["guide/seo-aeo-geo.html", "seo-common-mistakes", "買 GEO 秘訣、AI 能見度分數的坑"],
  ["guide/security-headers.html", "website-security-check", "網站被駭了嗎？先查弱密碼、更新與備份"],
  ["guide/seo-checklist.html", "website-health-check", "分數怎麼看、先修哪件"],
  ["privacy.html", "zh/", "開始免費健檢（繁中版）"],
];

test("five contextual internal links exist in page body with descriptive anchors", () => {
  for (const [page, href, anchor] of links) {
    const main = mainOf(read(page));
    assert.ok(
      main.includes(`<a href="${href}">${anchor}</a>`) ||
        main.includes(`<a class="cta-link" href="${href}">${anchor}</a>`),
      `${page} body -> ${href} (${anchor})`,
    );
    assert.ok(!anchor.includes("點這裡"), "anchor must describe the destination");
  }
});

test("privacy Chinese CTA goes to the zh tool, English CTA stays home", () => {
  const main = mainOf(read("privacy.html"));
  assert.ok(main.includes('<a class="cta-link" href="./">Start a free check</a>'));
  assert.ok(main.includes('<a class="cta-link" href="zh/">開始免費健檢（繁中版）</a>'));
  assert.ok(!main.includes("Start a free check · 開始免費健檢"), "old combined CTA gone");
});

test("seo-checklist FAQ schema stays in sync with the visible answer", () => {
  const html = read("guide/seo-checklist.html");
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/)[1]);
  const faq = ld["@graph"].find((x) => x["@type"] === "FAQPage");
  const q = faq.mainEntity.find((x) => x.name === "分數高就代表排名會好嗎？");
  assert.ok(q, "FAQ question present");
  // visible answer with the link markup stripped must equal schema text
  const visible = html.match(/<h3>分數高就代表排名會好嗎？<\/h3>\s*<p>([\s\S]*?)<\/p>/)[1]
    .replace(/<[^>]+>/g, "");
  assert.equal(visible, q.acceptedAnswer.text);
});
