import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze, CHECK_DEFS, DIMENSIONS } from "../src/audit-core.js";
import { validateUrl, isPrivateIp } from "../src/fetch-audit.js";

const goodHtml = `<!doctype html><html lang="en"><head>
<title>A useful page title for testing SEO checks</title>
<meta name="description" content="A clear description that is long enough to pass the length check and sell the click to readers.">
<link rel="canonical" href="https://example.com/page">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta property="og:title" content="Title"><meta property="og:description" content="Desc">
<meta property="og:image" content="https://example.com/og.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","name":"x"}</script>
</head><body><header><nav>${"<a href='/a'>a</a>".repeat(6)}</nav></header>
<main><h1>Heading</h1><h2>Section</h2><p>${"useful original content ".repeat(120)}</p>
<img src="/x.png" alt="a picture"></main><footer>f</footer></body></html>`;

const ctx = {
  url: "https://example.com/page", finalUrl: "https://example.com/page",
  status: 200, redirectCount: 0, loadMs: 400, htmlBytes: 40_000,
  robotsTxt: { found: true, hasSitemapRef: true, text: "User-agent: *\nAllow: /\n" },
  llmsTxt: { found: false },
  sitemap: { found: true, url: "https://example.com/sitemap.xml" },
};

test("weights sum to 100 and dimension points match weights", () => {
  assert.equal(DIMENSIONS.reduce((s, d) => s + d.weight, 0), 100);
  for (const d of DIMENSIONS) {
    const pts = CHECK_DEFS.filter((c) => c.dim === d.id).reduce((s, c) => s + c.points, 0);
    assert.equal(pts, d.weight, d.id);
  }
});

test("a well-built page scores high", () => {
  const r = analyze(goodHtml, ctx);
  assert.ok(r.score >= 95, `score ${r.score}`);
  assert.equal(r.unknownCount, 0);
});

test("an empty page scores low and lists priorities", () => {
  const r = analyze("<html><body>hi</body></html>", {
    url: "http://example.com/", finalUrl: "http://example.com/",
    status: 200, redirectCount: 3, loadMs: 9000, htmlBytes: 900_000,
    robotsTxt: { found: false }, sitemap: { found: false },
  });
  assert.ok(r.score < 35, `score ${r.score}`);
  assert.ok(r.priorities.length >= 10);
  assert.equal(r.priorities[0].lost >= r.priorities.at(-1).lost, true);
});

test("unknown checks are excluded, not scored as fail", () => {
  const r = analyze(goodHtml, { url: ctx.url, finalUrl: ctx.finalUrl });
  assert.ok(r.unknownCount >= 4);
  assert.ok(r.score >= 90, `score ${r.score}`);
});

test("noindex and invalid JSON-LD are caught", () => {
  const html = goodHtml
    .replace("</head>", '<meta name="robots" content="noindex"></head>')
    .replace('"@type":"WebPage"', '"@type":');
  const r = analyze(html, ctx);
  assert.equal(r.checks.find((c) => c.id === "robots-meta").status, "fail");
  assert.equal(r.checks.find((c) => c.id === "json-ld").status, "fail");
});

test("mixed content and missing alt are caught", () => {
  const html = goodHtml.replace('<img src="/x.png" alt="a picture">', '<img src="http://cdn.example.com/x.png">');
  const r = analyze(html, ctx);
  assert.equal(r.checks.find((c) => c.id === "mixed-content").status, "fail");
  assert.equal(r.checks.find((c) => c.id === "img-alt").status, "fail");
});

test("SSRF guard blocks private targets", () => {
  for (const bad of [
    "http://127.0.0.1/", "http://10.0.0.5/admin", "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data/", "http://localhost:8080/",
    "http://[::1]/", "ftp://example.com/", "https://user:pass@example.com/",
  ]) assert.throws(() => validateUrl(bad), undefined, bad);
  assert.equal(validateUrl("https://example.com/").hostname, "example.com");
  assert.equal(isPrivateIp("8.8.8.8"), false);
  assert.equal(isPrivateIp("172.16.0.1"), true);
});

test("hard caps ceiling fatal problems", () => {
  const noindex = analyze(goodHtml.replace("</head>", '<meta name="robots" content="noindex"></head>'), ctx);
  assert.ok(noindex.score <= 30 && noindex.caps.length >= 1);
  const http = analyze(goodHtml, { ...ctx, finalUrl: "http://example.com/page", url: "http://example.com/page" });
  assert.ok(http.score <= 50);
  const blocked = analyze(goodHtml, { ...ctx, robotsTxt: { found: true, text: "User-agent: *\nDisallow: /\n" } });
  assert.ok(blocked.score <= 35, `score ${blocked.score}`);
});

test("AI search bots: named group overrides star group", () => {
  const robots = "User-agent: *\nDisallow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n";
  const r = analyze(goodHtml, { ...ctx, robotsTxt: { found: true, text: robots } });
  const c = r.checks.find((x) => x.id === "ai-search-bots");
  assert.equal(c.status, "warn"); // OAI allowed, other three blocked by *
  assert.match(c.evidence, /Claude-SearchBot/);
  const info = r.checks.find((x) => x.id === "ai-training-bots");
  assert.equal(info.status, "info");
  assert.equal(info.earned, null);
});

test("WAF block yields no score, stack is detected", () => {
  const r = analyze(goodHtml, { ...ctx, status: 403 });
  assert.equal(r.score, null);
  assert.equal(r.blockedByWaf, true);
  const wp = analyze(goodHtml.replace("</body>", '<link href="/wp-content/themes/x/style.css"></body>'), ctx);
  assert.equal(wp.stack, "WordPress");
});

test("calibration 2026-12-15: unquoted and relative hrefs count as internal links", () => {
  const html = goodHtml.replace(
    "<main>",
    "<main><a href=/articles/>a</a><a href=WhatIs.html>b</a><a href=../up>c</a><a href='https://other.example/x'>d</a>"
  );
  const r = analyze(html, ctx);
  assert.equal(r.checks.find((c) => c.id === "internal-links").status, "pass");
  assert.match(r.checks.find((c) => c.id === "internal-links").evidence, /9 internal/);
});

test("calibration: old-style <HEADER> head element is not a landmark", () => {
  const html = "<html lang=en><HEADER><title>Old page title here ok</title></HEADER><body><h1>Hi</h1></body></html>";
  const r = analyze(html, ctx);
  assert.equal(r.checks.find((c) => c.id === "landmarks").status, "fail");
});

test("calibration: content-length pass line matches the ~300-word advice", () => {
  const thin = analyze(goodHtml.replace("useful original content ".repeat(120), "word ".repeat(170)), ctx);
  assert.equal(thin.checks.find((c) => c.id === "content-length").status, "warn");
});

test("calibration: load-time pass line survives cold-fetch baseline", () => {
  const r = analyze(goodHtml, { ...ctx, loadMs: 2400 });
  assert.equal(r.checks.find((c) => c.id === "load-time").status, "pass");
  const slow = analyze(goodHtml, { ...ctx, loadMs: 6000 });
  assert.equal(slow.checks.find((c) => c.id === "load-time").status, "fail");
});

test("calibration: JSON-LD name tokens all visible counts as match", () => {
  const html = goodHtml
    .replace('"name":"x"', '"name":"TaiCalc 生活計算工具"')
    .replace("<h1>Heading</h1>", "<h1>TaiCalc｜台灣生活計算工具</h1>");
  const r = analyze(html, ctx);
  assert.equal(r.checks.find((c) => c.id === "jsonld-visible").status, "pass");
});

test("calibration: empty canonical href warns instead of passing", () => {
  const r = analyze(goodHtml.replace('href="https://example.com/page"', 'href=""'), ctx);
  assert.equal(r.checks.find((c) => c.id === "canonical").status, "warn");
});
