import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateUrl, isPrivateIp, fetchPage, auditUrl } from "../src/fetch-audit.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("SSRF: localhost, private, reserved, metadata, non-http blocked with code", () => {
  for (const u of [
    "http://localhost/admin", "http://foo.localhost/", "http://127.0.0.1/",
    "http://10.0.0.5/", "http://172.16.0.1/", "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data/", "http://[::1]/",
    "http://[::ffff:7f00:1]/", "http://[fe80::1]/", "http://[fd00::1]/",
    "http://2130706433/", "http://0x7f000001/", "file:///etc/passwd",
    "ftp://example.com/", "https://user:pass@example.com/",
  ]) {
    assert.throws(() => validateUrl(u), (e) => e.code === "blocked-url", u);
  }
  assert.throws(() => validateUrl("not a url"), (e) => e.code === "invalid-url");
  assert.equal(isPrivateIp("8.8.8.8"), false);
  assert.equal(validateUrl("https://example.com/").hostname, "example.com");
});

test("SSRF: redirect to private address is re-validated and blocked", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, {
    status: 302, headers: { location: "http://127.0.0.1/admin" },
  });
  try {
    await assert.rejects(() => fetchPage("https://example.com/"),
      (e) => e.code === "blocked-url");
  } finally { globalThis.fetch = orig; }
});

test("fetch: timeout and network failures carry distinct codes", async () => {
  const orig = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new DOMException("timed out", "TimeoutError"); };
    await assert.rejects(() => fetchPage("https://example.com/"), (e) => e.code === "timeout");
    globalThis.fetch = async () => { throw new TypeError("fetch failed"); };
    await assert.rejects(() => fetchPage("https://example.com/"), (e) => e.code === "unreachable");
  } finally { globalThis.fetch = orig; }
});

test("fetch: response size is capped", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response("x".repeat(3_000_000), {
    status: 200, headers: { "content-type": "text/html" },
  });
  try {
    const page = await fetchPage("https://example.com/");
    assert.ok(page.html.length <= 2_000_000, `html ${page.html.length}`);
  } finally { globalThis.fetch = orig; }
});

test("audit: PDF/image URL returns not-html code, not a fake score", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response("%PDF-1.7 fake", {
    status: 200, headers: { "content-type": "application/pdf" },
  });
  try {
    await assert.rejects(() => auditUrl("https://example.com/file.pdf"),
      (e) => e.code === "not-html");
  } finally { globalThis.fetch = orig; }
});

test("UI: example button, progress steps, share/download/compare, feedback, scoring chart", () => {
  const html = read("index.html");
  const app = read("assets/app.js");
  for (const id of ["example-btn", "progress-steps", "share-btn", "download-md-btn",
    "download-json-btn", "compare-line", "weight-chart"]) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
  assert.ok(html.includes("github.com/lalawgwg99/seo-audit-skill/issues"), "feedback link");
  assert.ok(app.includes("localStorage"), "before/after compare stored locally");
  for (const code of ["invalid-url", "blocked-url", "timeout", "not-html", "rate-limited", "unreachable"]) {
    assert.ok(app.includes(code), `UI maps error code ${code}`);
  }
});

test("copy: performance boundary and monetization disclosure are explicit, bilingual", () => {
  const app = read("assets/app.js");
  const readme = read("README.md");
  for (const s of ["LCP", "CLS", "PageSpeed Insights"]) {
    assert.ok(app.includes(s) && readme.includes(s), s);
  }
  assert.ok(/none of our own affiliate links/i.test(app), "UI disclosure");
  assert.ok(readme.includes("目前沒有放我們自己的推廣連結"), "README zh disclosure");
});

test("repo docs: zh README, changelog, contributing, issue template, actions template section", () => {
  for (const p of ["README.zh-TW.md", "CHANGELOG.md", "CONTRIBUTING.md",
    ".github/ISSUE_TEMPLATE/bug_report.md"]) {
    assert.ok(read(p).length > 100, p);
  }
  const readme = read("README.md");
  assert.ok(readme.includes("templates/github-actions"), "actions template documented");
  assert.ok(/not yet verified|format-compatible/i.test(readme), "compatibility honesty");
});

test("skill bundle is standalone: scripts import siblings, not ../src", async () => {
  const { spawnSync } = await import("node:child_process");
  const { cpSync, mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  for (const f of ["seo-audit.mjs", "design-deep.mjs"]) {
    assert.ok(!read(`skills/seo-audit/scripts/${f}`).includes("../src/"), f);
  }
  const dir = mkdtempSync(join(tmpdir(), "seo-skill-"));
  cpSync(new URL("../skills/seo-audit", import.meta.url), dir, { recursive: true });
  const r = spawnSync("node", [join(dir, "scripts/seo-audit.mjs")], { encoding: "utf8" });
  assert.ok((r.stdout + r.stderr).includes("Usage: seo-audit"), r.stdout + r.stderr);
});

test("UI: five-dimension weights are a pie chart (30/25/20/15/10), bilingual scoring note", () => {
  const html = read("index.html");
  const app = read("assets/app.js");
  assert.ok(html.includes('class="weight-pie"'), "home pie svg");
  for (const pct of ["30%", "25%", "20%", "15%", "10%"]) {
    assert.ok(html.includes(`>${pct}</text>`), `pie slice label ${pct}`);
  }
  assert.ok(html.includes(">100</text>"), "pie centre 100");
  assert.ok(app.includes("pie-seg stroke-"), "result pie built from dimensions");
  assert.ok(app.includes("佔總分") && app.includes("of the total"), "share label bilingual");
  assert.ok(app.includes("通過拿滿分") && app.includes("full points for a pass"), "scoring note bilingual");
  assert.ok(!html.includes("weight-stack"), "stacked bar replaced by pie");
});

test("copy: no AI buzzwords in UI copy (zh/en)", () => {
  const ui = read("index.html") + read("assets/app.js");
  for (const w of ["賦能", "助力", "全方位", "一站式", "無縫", "卓越", "智能化", "深度解析", "全面提升",
    "leverage", "seamless", "comprehensive", "cutting-edge", "supercharge", "game-changer"]) {
    assert.ok(!ui.toLowerCase().includes(w.toLowerCase()), `buzzword: ${w}`);
  }
});
