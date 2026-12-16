#!/usr/bin/env node
// gsc.mjs — Search Console opportunity analysis with YOUR OWN OAuth
// grant. Data stays on this machine; nothing is uploaded.
//
// One-time setup (your own Google Cloud project, free):
//   1. Google Cloud Console > enable "Google Search Console API".
//   2. Credentials > Create OAuth client ID > Desktop app.
//   3. export GSC_CLIENT_ID=... GSC_CLIENT_SECRET=...
// Usage:
//   node bin/gsc.mjs auth                 # opens consent URL, saves token locally
//   node bin/gsc.mjs sites                # list your verified properties
//   node bin/gsc.mjs opportunities sc-domain:example.com [--days 28]
// Token file: ~/.config/seo-audit/gsc-token.json (mode 0600).

import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync, chmodSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { gscOpportunities } from "../src/gsc-opportunities.js";

const TOKEN_PATH = join(homedir(), ".config", "seo-audit", "gsc-token.json");
const clientId = process.env.GSC_CLIENT_ID;
const clientSecret = process.env.GSC_CLIENT_SECRET;
const [cmd, arg] = process.argv.slice(2);

function fail(msg) { console.error(msg); process.exit(1); }
function needClient() {
  if (!clientId || !clientSecret) {
    fail("Missing GSC_CLIENT_ID / GSC_CLIENT_SECRET.\n"
      + "Setup: Google Cloud Console > enable Search Console API > "
      + "Credentials > OAuth client ID (Desktop app), then export both.\n"
      + "缺少 GSC_CLIENT_ID／GSC_CLIENT_SECRET。請先在 Google Cloud Console "
      + "啟用 Search Console API、建立桌面版 OAuth 用戶端，再設定環境變數。");
  }
}
function loadToken() {
  if (!existsSync(TOKEN_PATH)) {
    fail("Not authorised yet. Run: node bin/gsc.mjs auth\n尚未授權，先跑 node bin/gsc.mjs auth");
  }
  return JSON.parse(readFileSync(TOKEN_PATH, "utf8"));
}
async function refreshIfNeeded(token) {
  if (token.expires_at && Date.now() < token.expires_at - 60_000) return token;
  needClient();
  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId, client_secret: clientSecret,
      refresh_token: token.refresh_token, grant_type: "refresh_token",
    }),
  });
  const data = await resp.json();
  if (!resp.ok) fail(`Token refresh failed: ${data.error_description || data.error}. Re-run auth.`);
  const next = { ...token, access_token: data.access_token,
    expires_at: Date.now() + data.expires_in * 1000 };
  saveToken(next);
  return next;
}
function saveToken(token) {
  mkdirSync(join(homedir(), ".config", "seo-audit"), { recursive: true });
  writeFileSync(TOKEN_PATH, JSON.stringify(token, null, 2));
  chmodSync(TOKEN_PATH, 0o600);
}

async function auth() {
  needClient();
  const port = 8765;
  const redirect = `http://127.0.0.1:${port}/callback`;
  const url = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
    client_id: clientId, redirect_uri: redirect, response_type: "code",
    scope: "https://www.googleapis.com/auth/webmasters.readonly",
    access_type: "offline", prompt: "consent",
  });
  console.log("Open this URL and approve read-only Search Console access:\n" + url);
  const code = await new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const u = new URL(req.url, redirect);
      const c = u.searchParams.get("code");
      res.end(c ? "Authorised. You can close this tab." : "No code received.");
      server.close();
      c ? resolve(c) : reject(new Error("No authorisation code returned."));
    });
    server.listen(port, "127.0.0.1");
    setTimeout(() => { server.close(); reject(new Error("Timed out waiting for consent (5 min).")); }, 300_000);
  });
  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId, client_secret: clientSecret, code,
      redirect_uri: redirect, grant_type: "authorization_code",
    }),
  });
  const data = await resp.json();
  if (!resp.ok) fail(`Token exchange failed: ${data.error_description || data.error}`);
  saveToken({ access_token: data.access_token, refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000 });
  console.log(`Saved token to ${TOKEN_PATH} (0600). Next: node bin/gsc.mjs sites`);
}

async function api(path, options = {}) {
  const token = await refreshIfNeeded(loadToken());
  const resp = await fetch(`https://www.googleapis.com/webmasters/v3${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token.access_token}`,
      "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    fail(`Search Console API HTTP ${resp.status}: ${data.error?.message || ""}\n`
      + "Check the property is verified under this account (node bin/gsc.mjs sites).");
  }
  return data;
}

if (cmd === "auth") {
  await auth();
} else if (cmd === "sites") {
  const data = await api("/sites");
  for (const s of data.siteEntry || []) {
    console.log(`${s.siteUrl}  (${s.permissionLevel})`);
  }
} else if (cmd === "opportunities") {
  if (!arg) fail("Usage: node bin/gsc.mjs opportunities <siteUrl> [--days 28]");
  const daysIdx = process.argv.indexOf("--days");
  const days = daysIdx > -1 ? Number(process.argv[daysIdx + 1]) || 28 : 28;
  const end = new Date(Date.now() - 2 * 86400000);
  const start = new Date(end.getTime() - days * 86400000);
  const fmt = (d) => d.toISOString().slice(0, 10);
  const data = await api(`/sites/${encodeURIComponent(arg)}/searchAnalytics/query`, {
    method: "POST",
    body: JSON.stringify({ startDate: fmt(start), endDate: fmt(end),
      dimensions: ["page", "query"], rowLimit: 1000 }),
  });
  const result = gscOpportunities(data.rows || []);
  console.log(JSON.stringify(result, null, 2));
} else {
  fail("Usage: node bin/gsc.mjs auth | sites | opportunities <siteUrl> [--days 28]");
}
