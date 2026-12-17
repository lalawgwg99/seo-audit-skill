// Guards from the 2026-12-17 full-feature verification audit:
// the bundled skill scripts must never drift from src/ again (they
// once scored example.com 55 while the live engine scored 48).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);

test("bundled skill scripts match src/ byte for byte", () => {
  for (const f of readdirSync(new URL("src/", root))) {
    const a = readFileSync(new URL(`src/${f}`, root), "utf8");
    const b = readFileSync(
      new URL(`skills/seo-audit/scripts/${f}`, root), "utf8");
    assert.equal(b, a, `skills/seo-audit/scripts/${f} drifted from src/${f}`);
  }
});

test("bundled skill CLIs match bin/ except import path", () => {
  for (const f of ["seo-audit.mjs", "design-deep.mjs", "autofix.mjs"]) {
    const a = readFileSync(new URL(`bin/${f}`, root), "utf8")
      .replaceAll("../src/", "./");
    const b = readFileSync(
      new URL(`skills/seo-audit/scripts/${f}`, root), "utf8");
    assert.equal(b, a, `skills/seo-audit/scripts/${f} drifted from bin/${f}`);
  }
});

test("MCP serverInfo version matches package.json", () => {
  const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
  const mcp = readFileSync(new URL("bin/mcp-server.mjs", root), "utf8");
  assert.ok(mcp.includes(`version: "${pkg.version}"`),
    "bin/mcp-server.mjs version string is stale");
});
