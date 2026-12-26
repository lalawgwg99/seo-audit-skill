// Growth checklist guards: three manual items, tuned by site type,
// bilingual, and never promising traffic.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { growthChecklist } from "../src/growth.js";

const TYPES = ["tool", "content", "commerce", "divination", "travel", "other"];

test("growth checklist: three manual items for every site type", () => {
  for (const type of TYPES) {
    const g = growthChecklist(type);
    assert.equal(g.siteType, type);
    assert.equal(g.items.length, 3, type);
    assert.deepEqual(g.items.map((i) => i.id),
      ["growth-gsc-sitemap", "growth-search-articles", "growth-comparison"]);
    for (const item of g.items) {
      assert.equal(item.manual, true);
      for (const lang of ["en", "zh"]) {
        assert.ok(item.title[lang].length > 3, `${type} ${item.id} title ${lang}`);
        assert.ok(item.body[lang].length > 10, `${type} ${item.id} body ${lang}`);
      }
    }
    assert.match(g.note.zh, /分數高只是地基，流量靠內容/);
    assert.match(g.note.en, /foundation/);
  }
});

test("growth checklist: article and comparison advice differ by site type", () => {
  const bodies = TYPES.map((t) => growthChecklist(t).items[1].body.zh);
  assert.equal(new Set(bodies).size, TYPES.length, "article advice must be type-specific");
  const comps = TYPES.map((t) => growthChecklist(t).items[2].body.zh);
  assert.equal(new Set(comps).size, TYPES.length, "comparison advice must be type-specific");
  // GSC step is the same for everyone and names the actual steps.
  assert.match(growthChecklist("tool").items[0].body.zh, /Search Console → Sitemaps/);
});

test("growth checklist: unknown type falls back to other, no traffic promise", () => {
  assert.equal(growthChecklist("nonsense").siteType, "other");
  assert.equal(growthChecklist(undefined).siteType, "other");
  const all = TYPES.flatMap((t) => {
    const g = growthChecklist(t);
    return [g.note.en, g.note.zh,
      ...g.items.flatMap((i) => [i.title.en, i.title.zh, i.body.en, i.body.zh])];
  }).join(" ");
  assert.doesNotMatch(all, /保證(會|有|帶來|提升)(流量|訪客|排名)|guarantee[ds]? (traffic|visitors|ranking)/i);
  assert.match(all, /沒人能保證/);
  assert.doesNotMatch(all, /\b\d+\s*(visitors|訪客|流量)/i);
});

test("growth checklist is wired into report, page, spec pack and CLI", () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  assert.match(read("src/health.js"), /growth: privateMode \? null : growthChecklist\(siteType\.type\)/);
  assert.match(read("index.html"), /id="growth-checklist"/);
  const app = read("assets/app.js");
  assert.match(app, /report\.growth/);
  // Spec-pack wording lives in the work-order formatter since the
  // per-AI-tool formats (2026-12-27); app.js passes growth into it.
  assert.match(app, /growth: r\.growth/);
  assert.match(read("assets/work-order.js"), /Manual growth tasks \(human work/);
  assert.match(read("bin/seo-audit.mjs"), /report\.growth/);
});
