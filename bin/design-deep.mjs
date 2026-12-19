#!/usr/bin/env node
// design-deep — deep render measurement with your local headless Chrome.
// Opens the page at 390px and 1440px, measures real layout (font sizes,
// touch targets, contrast, overflow, first screen), saves screenshots,
// and writes a metrics JSON you can import into the web checker to merge
// with the SEO report. Zero dependencies; needs Chrome/Chromium and
// Node >= 22 (global WebSocket for the DevTools protocol).
//
// Usage:
//   node bin/design-deep.mjs <url> [--out dir] [--chrome /path/to/chrome] [--allow-local]
// --allow-local permits localhost/private targets (auditing your own dev
// server). Without it, only public http/https URLs are rendered.
// Output: <out>/metrics.json + mobile-390.png + desktop-1440.png
//         (default out: ./design-deep-out)
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { lookup } from "node:dns/promises";
import { validateUrl, isPrivateIp } from "../src/fetch-audit.js";
import { METRICS_SCRIPT, VIEWPORTS } from "../src/render-metrics.js";
import { analyzeRenderedMetrics, designScore } from "../src/design-signals.js";

const args = process.argv.slice(2);
const urlArg = args.find((a) => !a.startsWith("--"));
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
if (!urlArg) {
  console.error("Usage: node bin/design-deep.mjs <url> [--out dir] [--chrome /path/to/chrome] [--allow-local]");
  process.exit(2);
}
if (typeof WebSocket === "undefined") {
  console.error("This CLI needs Node >= 22 (global WebSocket). Current: " + process.version);
  process.exit(2);
}
const target = /^https?:\/\//i.test(urlArg) ? urlArg : `https://${urlArg}`;
const outDir = opt("--out", "design-deep-out");

// Same SSRF posture as the audit CLI: public http/https only, and the
// hostname must not resolve to a private address.
const allowLocal = args.includes("--allow-local");
let parsed;
try {
  parsed = allowLocal ? new URL(target) : validateUrl(target);
  if (allowLocal && !["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only http/https URLs are allowed");
  }
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(parsed.hostname) && !parsed.hostname.includes(":")) {
    for (const r of allowLocal ? [] : await lookup(parsed.hostname, { all: true })) {
      if (isPrivateIp(r.address, { dnsResolved: true })) throw new Error(`Hostname resolves to a private address (${r.address})`);
    }
  }
} catch (err) {
  console.error(`Refused: ${err.message}`);
  process.exit(2);
}

function findChrome() {
  const candidates = [
    opt("--chrome", null), process.env.CHROME_BIN,
    "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    join(homedir(), ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome"),
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) || null;
}
const chromeBin = findChrome();
if (!chromeBin) {
  console.error("Chrome/Chromium not found. Install Chrome or pass --chrome /path/to/chrome (or set CHROME_BIN).");
  process.exit(2);
}

const profileDir = mkdtempSync(join(tmpdir(), "design-deep-"));
const port = 9300 + Math.floor(Math.random() * 500);
// Respect proxy env vars (corporate/sandbox egress): Chrome does not read
// them by itself. Credentials in the proxy URL are passed through to
// Chrome's flag only, never printed.
const proxyEnv = process.env.https_proxy || process.env.HTTPS_PROXY ||
  process.env.http_proxy || process.env.HTTP_PROXY || "";
let proxyFlag = [];
if (proxyEnv) {
  try {
    const u = new URL(proxyEnv);
    proxyFlag = [`--proxy-server=${u.protocol}//${u.host}`];
    // Proxy credentials are not passed: Chrome has no safe flag for them
    // and argv is world-readable. Authenticated proxies will fail the
    // load check below instead of producing a fake report.
  } catch { /* unparseable proxy env: let Chrome try direct */ }
}
const chrome = spawn(chromeBin, [
  "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", ...proxyFlag,
  `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`,
  "--window-size=1440,900", "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitForDebugger() {
  for (let i = 0; i < 50; i++) {
    try {
      const resp = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (resp.ok) return;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error("Chrome DevTools endpoint did not come up");
}

// Minimal CDP client over WebSocket.
function cdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params);
    }
  });
  return {
    ready: new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    }),
    send(method, params = {}) {
      const msgId = ++id;
      return new Promise((resolve, reject) => {
        pending.set(msgId, { resolve, reject });
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });
    },
    once(method, timeoutMs = 30000) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${method}`)), timeoutMs);
        const fn = (params) => { clearTimeout(timer); resolve(params); };
        if (!listeners.has(method)) listeners.set(method, []);
        listeners.get(method).push(fn);
      });
    },
    close() { try { ws.close(); } catch { /* already closed */ } },
  };
}

let client;
try {
  await waitForDebugger();
  const newTab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
  const tab = await newTab.json();
  client = cdpClient(tab.webSocketDebuggerUrl);
  await client.ready;
  await client.send("Page.enable");
  await client.send("Runtime.enable");

  mkdirSync(outDir, { recursive: true });
  const viewports = [];
  for (const vp of VIEWPORTS) {
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: vp.width, height: vp.height, deviceScaleFactor: 1,
      mobile: vp.width < 600,
    });
    const loaded = client.once("Page.loadEventFired", 45000).catch(() => null);
    await client.send("Page.navigate", { url: target });
    await loaded;
    await sleep(1200); // let fonts/late layout settle; measurement only
    // Never measure a Chrome error page and call it a design report.
    const landed = await client.send("Runtime.evaluate", {
      expression: "location.href", returnByValue: true,
    });
    const landedUrl = landed.result.value || "";
    if (landedUrl.startsWith("chrome-error://") || landedUrl === "about:blank") {
      throw new Error(`Page did not load in Chrome (${landedUrl}). Check the URL is public and reachable from this machine (proxy/firewall). No metrics were produced.`);
    }
    const evaluated = await client.send("Runtime.evaluate", {
      expression: METRICS_SCRIPT, returnByValue: true,
    });
    if (evaluated.exceptionDetails) {
      throw new Error("Metrics script failed: " +
        (evaluated.exceptionDetails.exception?.description || evaluated.exceptionDetails.text));
    }
    const shot = await client.send("Page.captureScreenshot", { format: "png" });
    const shotName = `${vp.label}.png`;
    writeFileSync(join(outDir, shotName), Buffer.from(shot.data, "base64"));
    viewports.push({ ...evaluated.result.value, label: vp.label, screenshot: shotName });
    console.log(`${vp.label}: overflowX=${viewports.at(-1).overflowX}px ` +
      `smallText=${Math.round(viewports.at(-1).smallTextRatio * 100)}% ` +
      `touchSmall=${viewports.at(-1).touchSmall.length} ` +
      `contrastBad=${viewports.at(-1).contrastBad} -> ${shotName}`);
  }

  const metrics = {
    kind: "design-deep-metrics", version: 1,
    url: target, capturedAt: new Date().toISOString(), viewports,
  };
  const checks = analyzeRenderedMetrics(metrics);
  metrics.checks = checks;
  metrics.designScore = designScore(checks);
  writeFileSync(join(outDir, "metrics.json"), JSON.stringify(metrics, null, 2));
  console.log(`\nRendered design score: ${metrics.designScore ?? "n/a"}/100 (style-only items excluded)`);
  for (const c of checks) console.log(`  ${c.status.padEnd(7)} ${c.title.en} — ${typeof c.evidence === "string" ? c.evidence : c.evidence.en}`);

  // Annotated screenshots (v1.19.0): real captures with issue pins.
  // Pins are placed by issue type (top/middle/bottom bands) — honest
  // approximation, labelled as such; the list below carries evidence.
  const escH = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const issues = checks.filter((c) => c.status === "fail" || c.status === "warn");
  const band = (id) => /contrast|touch|text|font/.test(id) ? 45 : /overflow|viewport|first/.test(id) ? 12 : 75;
  const annotated = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>標註截圖 — ${escH(target)}</title>
<style>body{font-family:system-ui,sans-serif;margin:16px}.shot{position:relative;display:inline-block;max-width:100%}
.shot img{max-width:100%;display:block}.pin{position:absolute;width:28px;height:28px;border-radius:50%;
background:#C84319;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;
transform:translate(-50%,-50%);border:2px solid #fff}</style></head><body>
<h1>標註截圖</h1><p>真截圖，圖釘位置依問題類型約略標示（上／中／下區），證據看下方清單。</p>
${viewports.map((v) => `<h2>${escH(v.label)}</h2><div class="shot"><img src="${escH(v.screenshot)}" alt="">
${issues.map((c, i) => `<span class="pin" style="left:${12 + (i % 6) * 14}%;top:${band(c.id)}%" title="${escH(c.title.zh || c.title.en)}">${i + 1}</span>`).join("")}
</div>`).join("")}
<ol>${issues.map((c) => `<li><strong>${escH(c.title.zh || c.title.en)}</strong> — ${escH(typeof c.evidence === "string" ? c.evidence : (c.evidence.zh || c.evidence.en))}</li>`).join("")}</ol>
</body></html>`;
  writeFileSync(join(outDir, "annotated.html"), annotated);
  console.log(`Wrote ${join(outDir, "annotated.html")} — real screenshots with issue pins.`);
  console.log(`\nWrote ${join(outDir, "metrics.json")} — import it in the web checker to merge with the SEO report.`);
} catch (err) {
  console.error(`Deep render failed: ${err?.message || err}`);
  process.exitCode = 1;
} finally {
  client?.close();
  chrome.kill("SIGTERM");
  await sleep(300);
  try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* temp dir */ }
}
