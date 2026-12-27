import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../src/audit-core.js";
import { probeFaviconFiles } from "../src/fetch-audit.js";

const baseCtx = {
  url: "https://example.com/", finalUrl: "https://example.com/",
  status: 200, redirectCount: 0, loadMs: 400, htmlBytes: 40_000,
  robotsTxt: { found: true, hasSitemapRef: true, text: "User-agent: *\nAllow: /\n" },
  llmsTxt: { found: false },
  sitemap: { found: true, url: "https://example.com/sitemap.xml" },
};
const page = (head) => `<!doctype html><html lang="en"><head><title>A useful page title for testing checks</title>${head}</head><body><main><h1>Hi</h1></main></body></html>`;
const faviconOf = (html, ctx) =>
  analyze(html, { ...baseCtx, ...ctx }).checks.find((c) => c.id === "favicon");

test("favicon: declared + ico + apple + manifest 192/512 = pass", () => {
  const c = faviconOf(
    page('<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">'),
    { faviconFiles: { ico: true, appleTouch: true, manifest: { found: true, sizes: [192, 512] } } });
  assert.equal(c.status, "pass");
});

test("favicon: SVG-only declaration with missing .ico file = warn (Bing stale icon)", () => {
  const c = faviconOf(
    page('<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">'),
    { faviconFiles: { ico: false, appleTouch: false, manifest: { found: false, sizes: [] } } });
  assert.equal(c.status, "warn");
  assert.match(c.evidence, /favicon\.ico missing/);
  assert.match(c.evidence, /apple-touch-icon missing/);
  assert.match(c.evidence, /manifest/);
});

test("favicon: nothing declared and no .ico = fail", () => {
  const c = faviconOf(page(""),
    { faviconFiles: { ico: false, appleTouch: false, manifest: { found: false, sizes: [] } } });
  assert.equal(c.status, "fail");
});

test("favicon: undeclared but /favicon.ico exists = warn, not fail", () => {
  const c = faviconOf(page(""),
    { faviconFiles: { ico: true, appleTouch: true, manifest: { found: true, sizes: [192, 512] } } });
  assert.equal(c.status, "warn");
  assert.match(c.evidence, /no rel=icon declared/);
});

test("favicon: unverifiable parts (WAF/timeout) are never penalised", () => {
  const c = faviconOf(
    page('<link rel="icon" href="/favicon.svg">'),
    { faviconFiles: { ico: null, appleTouch: null, manifest: null } });
  assert.equal(c.status, "pass");
  assert.match(c.evidence, /unverifiable, not penalised/);
});

test("favicon: manifest with only 192 = warn naming the sizes", () => {
  const c = faviconOf(
    page('<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/a.png"><link rel="manifest" href="/m.json">'),
    { faviconFiles: { ico: true, appleTouch: true, manifest: { found: true, sizes: [192] } } });
  assert.equal(c.status, "warn");
  assert.match(c.evidence, /manifest icons incomplete \(sizes: 192/);
});

test("favicon: no probe (proxy/autofix path) keeps declared-or-not grading", () => {
  assert.equal(faviconOf(page('<link rel="icon" href="/f.svg">'), {}).status, "pass");
  assert.equal(faviconOf(page(""), {}).status, "fail");
});

test("favicon: private mode skips the check entirely", () => {
  const r = analyze(
    page('<meta name="robots" content="noindex">'),
    { ...baseCtx, intent: "private",
      faviconFiles: { ico: false, appleTouch: false, manifest: { found: false, sizes: [] } } });
  const c = r.checks.find((x) => x.id === "favicon");
  assert.ok(!c || c.status === "skipped", `favicon in private mode: ${c?.status}`);
  assert.ok(!r.priorities.some((p) => p.id === "favicon"));
});

// --- probe: content-type + magic bytes, SPA fallback is not an icon ---
function stubFetch(routes) {
  const orig = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const path = new URL(url).pathname;
    const r = routes[path];
    if (!r) return new Response("not found", { status: 404 });
    return new Response(r.body, { status: r.status ?? 200, headers: { "content-type": r.ct } });
  };
  return () => { globalThis.fetch = orig; };
}
const ICO = new Uint8Array([0x00, 0x00, 0x01, 0x00, 0x03, 0x00]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);

test("probe: real ico/png/manifest detected", async () => {
  const restore = stubFetch({
    "/favicon.ico": { body: ICO, ct: "image/x-icon" },
    "/apple-touch-icon.png": { body: PNG, ct: "image/png" },
    "/site.webmanifest": { body: JSON.stringify({ icons: [{ sizes: "192x192" }, { sizes: "512x512" }] }), ct: "application/manifest+json" },
  });
  try {
    const ff = await probeFaviconFiles("https://example.com",
      '<link rel="manifest" href="/site.webmanifest">', "https://example.com/");
    assert.deepEqual(ff, { ico: true, appleTouch: true, manifest: { found: true, sizes: [192, 512] } });
  } finally { restore(); }
});

test("probe: SPA fallback 200 + index.html is NOT an icon", async () => {
  const restore = stubFetch({
    "/favicon.ico": { body: "<!doctype html><html><body>app</body></html>", ct: "text/html; charset=utf-8" },
    "/apple-touch-icon.png": { body: "<!doctype html><html></html>", ct: "text/html" },
  });
  try {
    const ff = await probeFaviconFiles("https://example.com", "", "https://example.com/");
    assert.equal(ff.ico, false);
    assert.equal(ff.appleTouch, false);
    assert.deepEqual(ff.manifest, { found: false, sizes: [] });
  } finally { restore(); }
});

test("probe: 404 = missing, 403 = unverifiable (null)", async () => {
  const restore = stubFetch({
    "/apple-touch-icon.png": { body: "blocked", status: 403, ct: "text/html" },
  });
  try {
    const ff = await probeFaviconFiles("https://example.com", "", "https://example.com/");
    assert.equal(ff.ico, false);
    assert.equal(ff.appleTouch, null);
  } finally { restore(); }
});

test("probe: declared apple/manifest hrefs are the ones fetched", async () => {
  const restore = stubFetch({
    "/favicon.ico": { body: ICO, ct: "image/vnd.microsoft.icon" },
    "/icons/touch.png": { body: PNG, ct: "image/png" },
    "/app.webmanifest": { body: JSON.stringify({ icons: [{ sizes: "192x192 512x512" }] }), ct: "application/json" },
  });
  try {
    const ff = await probeFaviconFiles("https://example.com",
      '<link rel="apple-touch-icon" href="/icons/touch.png"><link rel="manifest" href="/app.webmanifest">',
      "https://example.com/page");
    assert.equal(ff.appleTouch, true);
    assert.deepEqual(ff.manifest.sizes, [192, 512]);
  } finally { restore(); }
});

test("own site ships the full icon set", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  for (const f of ["favicon.ico", "favicon.svg", "apple-touch-icon.png", "assets/icon-192.png", "assets/icon-512.png", "site.webmanifest"]) {
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
  }
  const manifest = JSON.parse(readFileSync(new URL("../site.webmanifest", import.meta.url), "utf8"));
  const sizes = manifest.icons.flatMap((i) => i.sizes.split(/\s+/));
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"));
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const needle of ['rel="icon" href="favicon.ico"', 'rel="icon" href="favicon.svg" type="image/svg+xml"', 'rel="apple-touch-icon"', 'rel="manifest"']) {
    assert.ok(index.includes(needle), needle);
  }
});

test("favicon: empty data URI declaration (example.com idiom) is not an icon", () => {
  const c = faviconOf(page("<link rel=icon href=data:,>"),
    { faviconFiles: { ico: false, appleTouch: false, manifest: { found: false, sizes: [] } } });
  assert.equal(c.status, "fail");
  const inline = faviconOf(
    page('<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22></svg>">'),
    { faviconFiles: { ico: true, appleTouch: true, manifest: { found: true, sizes: [192, 512] } } });
  assert.equal(inline.status, "pass");
});
