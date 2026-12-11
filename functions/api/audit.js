// Cloudflare Pages Function: GET /api/audit?url=https://example.com
// Same engine as the CLI. SSRF guards live in src/fetch-audit.js
// (http/https only, private/local targets blocked, redirect + size caps).
import { auditUrl } from "../../src/fetch-audit.js";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" };

export async function onRequestOptions() {
  return new Response(null, { headers: CORS });
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url).searchParams.get("url");
  if (!url) {
    return Response.json({ error: "Missing ?url= parameter" }, { status: 400, headers: CORS });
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
