import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCrux, fetchCrux } from "../src/crux.js";
import { parseSafeBrowsing, fetchSafeBrowsing } from "../src/safebrowsing.js";
import { parseDnsTxt, checkEmailDns } from "../src/dns-checks.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("google: CrUX parse p75 field data, 404 means too little traffic", async () => {
  const data = { record: { metrics: {
    largest_contentful_paint: { percentiles: { p75: 2600 } },
    cumulative_layout_shift: { percentiles: { p75: "0.06" } },
    interaction_to_next_paint: { percentiles: { p75: 190 } },
  } } };
  const r = parseCrux(data, "PHONE");
  assert.equal(r.available, true);
  assert.equal(r.lcpMs, 2600);
  assert.equal(r.cls, 0.06);
  assert.equal(r.inpMs, 190);
  const notFound = async () => ({ ok: false, status: 404,
    json: async () => ({ error: { message: "chrome ux report data not found" } }) });
  const r2 = await fetchCrux("https://small.example/", { key: "k", fetchImpl: notFound });
  assert.equal(r2.available, false);
  assert.match(r2.note.zh, /訪客太少/);
  await assert.rejects(fetchCrux("https://a.example/", { fetchImpl: notFound }), /key/i);
});

test("google: Safe Browsing hit is P0-grade, clean is pass, key required", async () => {
  const hit = parseSafeBrowsing({ matches: [{
    threatType: "SOCIAL_ENGINEERING", platformType: "ANY_PLATFORM",
    threat: { url: "https://bad.example/" },
  }] });
  assert.equal(hit.listed, true);
  assert.equal(hit.matches[0].threatType, "SOCIAL_ENGINEERING");
  assert.equal(parseSafeBrowsing({}).listed, false);
  await assert.rejects(
    fetchSafeBrowsing("https://a.example/", { fetchImpl: async () => ({ ok: true, json: async () => ({}) }) }),
    /key/i);
  const cli = read("bin/seo-audit.mjs");
  assert.match(cli, /--safe-browsing/);
  assert.match(cli, /GOOGLE_API_KEY/);
});

test("google: SPF/DMARC via DNS-over-HTTPS, missing is said plainly", async () => {
  assert.equal(parseDnsTxt({ Answer: [{ data: '"v=spf1 include:_spf.google.com ~all"' }] }, "v=spf1").found, true);
  assert.equal(parseDnsTxt({ Answer: [{ data: '"google-site-verification=abc"' }] }, "v=spf1").found, false);
  assert.equal(parseDnsTxt({}, "v=DMARC1").found, false);
  const fakeFetch = async (url) => ({
    ok: true,
    json: async () => String(url).includes("_dmarc")
      ? { Answer: [{ data: '"v=DMARC1; p=none"' }] }
      : { Answer: [{ data: '"v=spf1 -all"' }] },
  });
  const r = await checkEmailDns("example.com", { fetchImpl: fakeFetch });
  assert.equal(r.spf.found, true);
  assert.equal(r.dmarc.found, true);
  assert.match(read("bin/seo-audit.mjs"), /--dns-checks/);
});

test("google: docs carry free-key steps, non-commercial note, GSC/GA4 later", () => {
  const readme = read("README.md") + read("README.zh-TW.md");
  assert.match(readme, /PageSpeed Insights API/);
  assert.match(readme, /Safe Browsing/);
  assert.match(readme, /non-commercial|非商業/);
  assert.match(readme, /Search Console/);
});
