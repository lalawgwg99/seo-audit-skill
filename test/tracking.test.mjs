import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { buildWebhookPayload, sendWebhook } from "../src/webhook.js";
import { validateSubscription, trackingChanges, MAX_PER_EMAIL } from "../src/subscribe.js";

const report = (seo, p0 = []) => ({ finalUrl: "https://a.example/",
  score: seo, design: { score: 80 }, security: { score: 90, checks: [] },
  actionPlan: { tiers: { P0: p0, P1: [], P2: [] } } });

test("webhook payload: scores, changes, new P0, no secrets", () => {
  const prev = report(90, [{ id: "x", title: { en: "X", zh: "X" } }]);
  const now = report(82, [{ id: "x", title: { en: "X", zh: "X" } },
    { id: "y", jobId: "J01", title: { en: "Y", zh: "Y" } }]);
  const p = buildWebhookPayload(now, { previous: prev,
    reportUrl: "https://seo-audit-skill.pages.dev/?url=https://a.example" });
  assert.equal(p.changes.seo, -8);
  assert.equal(p.newP0.length, 1);
  assert.equal(p.newP0[0].id, "y");
  assert.match(p.text, /seo 82/);
  assert.doesNotMatch(JSON.stringify(p), /token|api[_-]?key|secret/i);
});

test("webhook delivery: real local endpoint receives, retries on 500", async () => {
  let hits = 0;
  let body = "";
  const server = createServer((req, res) => {
    hits++;
    req.on("data", (c) => { body += c; });
    req.on("end", () => {
      res.statusCode = hits === 1 ? 500 : 200;
      res.end("ok");
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}/hook`;
  const result = await sendWebhook(url,
    buildWebhookPayload(report(90)), { sleep: async () => {} });
  server.close();
  assert.equal(result.ok, true);
  assert.equal(result.attempts, 2);
  assert.match(body, /audit-complete/);
});

test("subscription validation + cap + privacy", () => {
  assert.equal(validateSubscription({ email: "a@b.co", url: "example.com" }).ok, true);
  assert.equal(validateSubscription({ email: "nope", url: "example.com" }).code, "invalid-email");
  assert.equal(validateSubscription({ email: "a@b.co", url: "http://localhost:3000" }).code, "blocked-url");
  assert.equal(MAX_PER_EMAIL, 5);
});

test("tracking changes: score drop, new P0, lost security header", () => {
  const prev = { scores: { seo: 95, design: 80, security: 100 },
    p0Ids: [], secHeaders: [{ id: "sec-hsts", status: "pass" }] };
  const now = report(88, [{ id: "canonical", title: { en: "C", zh: "C" } }]);
  now.security = { score: 85, checks: [{ id: "sec-hsts", status: "fail" }] };
  const r = trackingChanges(prev, now);
  assert.ok(r.changes.some((c) => c.subject === "seo" && c.delta === -7));
  assert.equal(r.newP0.length, 1);
  assert.deepEqual(r.lostHeaders, ["sec-hsts"]);
});
