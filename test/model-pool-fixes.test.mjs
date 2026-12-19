// model-pool-fixes.test.mjs — regressions from the 2026-12-19 model-pool
// re-audit (XSS / SSRF / security false-judgement batches). Only claims
// verified against the code are locked in here; see
// docs/model-pool-audit-2026-12-19.md for the false positives.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateUrl, dohResolveCheck, readCapped } from "../src/fetch-audit.js";
import { sensitiveSignature, looksLikeDirectoryListing, securityChecks } from "../src/security.js";

test("SSRF: reserved TLDs blocked, decimal/octal/hex IPs normalised then blocked", () => {
  for (const bad of [
    "https://app.example/", "https://app.test/", "https://app.invalid/",
    "http://0x7f000001/", "http://2130706433/", "http://0177.0.0.1/",
  ]) assert.throws(() => validateUrl(bad), undefined, bad);
  assert.equal(validateUrl("https://example.com/").hostname, "example.com");
});

test("SSRF: dohResolveCheck blocks private answers, passes public, fails open on DoH error", async () => {
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => ({
      ok: true,
      json: async () => ({
        Answer: String(url).includes("type=A")
          ? [{ type: 1, data: "127.0.0.1" }] : [],
      }),
    });
    await assert.rejects(() => dohResolveCheck("evil-rebind.example.org"), /private/);

    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ Answer: [{ type: 1, data: "93.184.216.34" }] }),
    });
    await dohResolveCheck("public.example.org"); // must not throw

    globalThis.fetch = async () => { throw new Error("doh down"); };
    await dohResolveCheck("doh-down.example.org"); // fail open, documented

    await dohResolveCheck("127.0.0.1"); // literals handled by validateUrl
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("SSRF: readCapped cancels the stream once over cap", async () => {
  let cancelled = false;
  const resp = {
    headers: { get: () => null },
    body: {
      getReader: () => ({
        read: async () => ({ done: false, value: new Uint8Array(1000) }),
        cancel: async () => { cancelled = true; },
      }),
    },
  };
  const { text } = await readCapped(resp, 1500);
  assert.equal(text.length, 1500);
  assert.equal(cancelled, true);
});

test("security: lowercase/mixed-case .env keys detected", () => {
  assert.equal(sensitiveSignature("env", "api_key=abc123\ndb_pass=xyz\n"), true);
  assert.equal(sensitiveSignature("env", "Api_Key=abc123\n"), true);
  assert.equal(sensitiveSignature("env", "app_env=production\n"), false);
});

test("security: zip spanning signature PK\\x07\\x08 detected", () => {
  assert.equal(sensitiveSignature("zip", "PK\x07\x08rest"), true);
});

test("security: real autoindex page is a directory listing", () => {
  assert.equal(
    looksLikeDirectoryListing('<title>Index of /files</title><pre><a href="../">Parent Directory</a></pre>'),
    true);
});

test("security: mixed content via srcset / CSS url() / meta refresh caught", () => {
  const byId = (html) => securityChecks({
    headers: {}, html, finalUrl: "https://x.example/",
  }).find((c) => c.id === "sec-mixed-content").status;
  assert.equal(byId('<img srcset="http://cdn.example/a.png 1x">'), "fail");
  assert.equal(byId("<style>.a{background:url(http://cdn.example/a.png)}</style>"), "fail");
  assert.equal(byId('<meta http-equiv="refresh" content="0;url=http://x.example/">'), "fail");
  assert.equal(byId('<img src="https://cdn.example/a.png">'), "pass");
});

test("security: CSP default-src unsafe-inline is warn (pool claim was false)", () => {
  const csp = securityChecks({
    headers: { "content-security-policy": "default-src 'self' 'unsafe-inline'" },
    html: "", finalUrl: "https://x.example/",
  }).find((c) => c.id === "sec-csp");
  assert.equal(csp.status, "warn");
});
