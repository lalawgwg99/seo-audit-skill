// Cloudflare Pages Function: GET /api/audit?url=https://example.com
// Same engine as the CLI (SEO + static design signals + site type +
// monetization gate + P0/P1/P2 action plan). SSRF guards live in
// src/fetch-audit.js. Abuse guards here: per-IP rate limit (best-effort,
// per isolate) and a 5-minute public cache so repeat audits of the same
// URL do not re-fetch the target.
import { auditUrl } from "../../src/fetch-audit.js";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" };
const RATE_LIMIT = 30; // audits per IP per minute
const hits = new Map();

function rateLimited(request) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  const windowStart = now - 60_000;
  const list = (hits.get(ip) || []).filter((t) => t > windowStart);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear(); // bound memory on a busy isolate
  return list.length > RATE_LIMIT;
}

export async function onRequestOptions() {
  return new Response(null, { headers: CORS });
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url).searchParams.get("url");
  if (!url) {
    return Response.json({ error: "Missing ?url= parameter" }, { status: 400, headers: CORS });
  }
  if (rateLimited(request)) {
    return Response.json(
      { error: "Too many audits from this address. Wait a minute and try again." },
      { status: 429, headers: { ...CORS, "retry-after": "60" } },
    );
  }
  try {
    const report = await auditUrl(url);
    return Response.json(report, {
      headers: { ...CORS, "cache-control": "public, max-age=300" },
    });
  } catch (err) {
    return Response.json({ error: String(err?.message || err) }, { status: 422, headers: CORS });
  }
}
