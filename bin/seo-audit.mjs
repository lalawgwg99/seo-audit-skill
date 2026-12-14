#!/usr/bin/env node
// seo-audit CLI — zero dependencies, Node >= 18
// Usage: node bin/seo-audit.mjs <url> [--lang en|zh] [--json] [--md]
import { lookup } from "node:dns/promises";
import { auditUrl, isPrivateIp } from "../src/fetch-audit.js";
import { gradeLabel } from "../src/audit-core.js";

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("--"));
const lang = args.includes("--lang") ? args[args.indexOf("--lang") + 1] : (args.includes("--zh") ? "zh" : "en");
const asJson = args.includes("--json");
const asMd = args.includes("--md");
const asFixPlan = args.includes("--fix-plan");

if (!url) {
  console.error("Usage: seo-audit <url> [--lang en|zh] [--json] [--md] [--fix-plan]");
  process.exit(2);
}
const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;

// DNS-level SSRF guard for the CLI: block hostnames resolving to private IPs.
async function resolveCheck(hostname) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":")) return; // literal already checked
  const records = await lookup(hostname, { all: true });
  for (const r of records) {
    if (isPrivateIp(r.address)) throw new Error(`Hostname resolves to a private address (${r.address})`);
  }
}

let report;
try {
  report = await auditUrl(target, { resolveCheck });
} catch (err) {
  console.error(`Audit failed for ${target}: ${err?.message || err}`);
  console.error("The site may be unreachable, too slow, or blocking this fetcher. No score was produced.");
  process.exit(1);
}

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

const STACK_HINTS = {
  "WordPress": "Use an SEO plugin (e.g. Rank Math) for canonical/sitemap/OG; check Settings > Reading for the search-engine discouragement toggle.",
  "Next.js": "Use the Metadata API (generateMetadata) for title/description/OG, app/sitemap.ts and app/robots.ts; prefer SSG/SSR so content is in the static HTML.",
  "Nuxt": "Use useSeoMeta/useHead, @nuxtjs/sitemap and robots modules; prerender key routes.",
  "Astro": "Set site in astro.config for canonical/sitemap (@astrojs/sitemap); put meta/OG in the base layout head.",
  "Shopify": "Edit theme.liquid head for meta/OG/JSON-LD; sitemap.xml and robots.txt are platform-generated (robots via robots.txt.liquid).",
  "Hugo": "Set baseURL, enable sitemap output, put meta/OG/JSON-LD in layouts/partials/head.html.",
  "Jekyll": "Use jekyll-seo-tag and jekyll-sitemap plugins; set url in _config.yml.",
  "SvelteKit": "Use <svelte:head> per route and prerender key pages; add static/robots.txt and a sitemap endpoint.",
};

if (asFixPlan) {
  const L2 = lang === "zh" ? "zh" : "en";
  console.log(`# FIX_PLAN — ${report.finalUrl}`);
  console.log(`\nScore: ${report.score ?? "n/a (blocked)"}/100 · Stack: ${report.stack}`);
  if (report.caps?.length) console.log(`Hard caps applied: ${report.caps.map((c) => `${c.reason} -> max ${c.limit}`).join("; ")}`);
  if (STACK_HINTS[report.stack]) console.log(`\nStack note (${report.stack}): ${STACK_HINTS[report.stack]}`);
  console.log(`\n## Fix in this order\n`);
  report.priorities.forEach((c, i) => {
    console.log(`${i + 1}. [${c.severity}/${c.evidenceLevel}] ${c.title[L2]} — evidence: ${c.evidence}`);
    console.log(`   Fix: ${c.fix[L2]}`);
  });
  console.log(`\n## Prompt for your AI coding tool\n`);
  console.log("```text");
  console.log(`Fix the SEO issues below on ${report.finalUrl} (stack: ${report.stack}). Work in order, show the diff for each, and do not change visible copy meaning. After fixing, re-run: node bin/seo-audit.mjs ${report.finalUrl} --md`);
  report.priorities.slice(0, 10).forEach((c, i) => console.log(`${i + 1}. ${c.title.en}: ${c.evidence}. ${c.fix.en}`));
  console.log("```");
  process.exit(0);
}

const L = lang === "zh" ? "zh" : "en";
const t = {
  en: { score: "SEO score", dims: "Dimensions", fix: "Fix first (by lost points)", all: "All checks", unknown: "checks could not be verified on this fetch path and were excluded from scoring" },
  zh: { score: "SEO 總分", dims: "各維度", fix: "優先修復（依扣分排序）", all: "全部檢查", unknown: "項檢查在此抓取路徑無法驗證，已排除計分" },
}[L];
const icon = { pass: "✓", warn: "!", fail: "✗", unknown: "?" };

if (asMd) {
  console.log(`# SEO audit — ${report.finalUrl}\n`);
  console.log(report.blockedByWaf
    ? `**${L === "zh" ? "被 WAF/機器人防護擋下，無法評分。請改用本機 CLI 檢測。" : "Blocked by WAF/bot protection — no score. Run the local CLI instead."}**\n`
    : `**${t.score}: ${report.score}/100 (${report.grade} · ${gradeLabel(report.score, L)})** · stack: ${report.stack}\n`);
  if (report.caps?.length) console.log(`> Hard caps: ${report.caps.map((c) => `${c.reason} -> max ${c.limit}`).join("; ")}\n`);
  console.log(`## ${t.dims}\n`);
  for (const d of report.dimensions) console.log(`- ${d[L]}: ${d.score ?? "—"}/100 (weight ${d.weight}%)`);
  console.log(`\n## ${t.fix}\n`);
  report.priorities.forEach((c, i) => {
    console.log(`${i + 1}. ${icon[c.status]} **${c.title[L]}** — ${c.evidence}`);
    console.log(`   ${c.fix[L]}`);
  });
  console.log(`\n## ${t.all}\n`);
  for (const c of report.checks) console.log(`- ${icon[c.status]} ${c.title[L]}: ${c.evidence}`);
  if (report.unknownCount) console.log(`\n> ${report.unknownCount} ${t.unknown}.`);
} else {
  console.log(`\nSEO audit — ${report.finalUrl}`);
  if (report.blockedByWaf) console.log(L === "zh" ? "被 WAF/機器人防護擋下，無法評分（這不代表網站 SEO 差）。" : "Blocked by WAF/bot protection — no score (this says nothing about the site's SEO).");
  else console.log(`${t.score}: ${report.score}/100  (${report.grade} · ${gradeLabel(report.score, L)})  stack: ${report.stack}\n`);
  if (report.caps?.length) console.log(`Hard caps: ${report.caps.map((c) => `${c.reason} -> max ${c.limit}`).join("; ")}\n`);
  for (const d of report.dimensions) console.log(`  ${d[L].padEnd(28)} ${String(d.score ?? "—").padStart(3)}/100`);
  console.log(`\n${t.fix}:`);
  report.priorities.slice(0, 10).forEach((c, i) => {
    console.log(`  ${i + 1}. ${icon[c.status]} ${c.title[L]} — ${c.evidence}`);
    console.log(`     ${c.fix[L]}`);
  });
  if (report.unknownCount) console.log(`\n(${report.unknownCount} ${t.unknown})`);
  console.log("");
}
