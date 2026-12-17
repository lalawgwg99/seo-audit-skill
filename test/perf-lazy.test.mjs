// Performance guards: the audit engine loads lazily (first paint must
// not parse ~220KB of engine modules), and static assets carry cache
// headers so repeat visits do not revalidate every module.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");
const headers = readFileSync(new URL("../_headers", import.meta.url), "utf8");

test("app.js statically imports no engine modules", () => {
  const staticImports = app.match(/^import .*$/gm) || [];
  for (const line of staticImports) {
    assert.ok(!line.includes("../src/"), `static engine import: ${line}`);
  }
});

test("engine modules load via dynamic import", () => {
  for (const mod of ["audit-core", "health", "consequences", "autofix", "copy-check"]) {
    assert.ok(app.includes(`import("../src/${mod}.js")`), mod);
  }
});

test("assets and src carry cache headers", () => {
  assert.match(headers, /\/assets\/\*\n\s+Cache-Control: public, max-age=600, stale-while-revalidate=86400/);
  assert.match(headers, /\/src\/\*\n\s+Cache-Control: public, max-age=600, stale-while-revalidate=86400/);
});
