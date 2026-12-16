#!/usr/bin/env node
// seo-audit CLI — zero dependencies, Node >= 18
// Usage: node bin/seo-audit.mjs <url> [--lang en|zh] [--json] [--md] [--fix-plan] [--rendered metrics.json]
import { lookup } from "node:dns/promises";
import { auditUrl, isPrivateIp } from "../src/fetch-audit.js";
import { crawlSite } from "../src/crawl.js";
import { gradeLabel } from "../src/audit-core.js";
import { mergeRenderedMetrics } from "../src/health.js";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("--"));
const lang = args.includes("--lang") ? args[args.indexOf("--lang") + 1] : (args.includes("--zh") ? "zh" : "en");
const asJson = args.includes("--json");
const asMd = args.includes("--md");
const asFixPlan = args.includes("--fix-plan");
const asCrawl = args.includes("--crawl");
const maxPages = args.includes("--max-pages")
  ? Math.max(1, Math.min(2000, Number(args[args.indexOf("--max-pages") + 1]) || 500))
  : 500;

if (!url) {
  console.error("Usage: seo-audit <url> [--lang en|zh] [--json] [--md] [--fix-plan] [--crawl [--max-pages N]] [--rendered metrics.json]");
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
  if (asCrawl) {
    report = await crawlSite(target, {
      maxPages, sample: false, concurrency: 4, delayMs: 250, resolveCheck,
      onProgress: (done, total) => {
        if (!asJson) process.stderr.write(`\rCrawling… ${done}/${total} pages`);
      },
    });
    if (!asJson) process.stderr.write("\n");
    printCrawl(report);
    process.exit(0);
  }
  report = await auditUrl(target, { resolveCheck });
  const renderedPath = args.includes("--rendered") ? args[args.indexOf("--rendered") + 1] : null;
  if (renderedPath) {
    const metrics = JSON.parse(readFileSync(renderedPath, "utf8"));
    if (metrics.kind !== "design-deep-metrics") throw new Error("--rendered file is not a design-deep metrics.json");
    report = mergeRenderedMetrics(report, metrics);
  }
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

const evText = (c, l) => {
  const e = c?.evidence;
  if (typeof e === "string") return e;
  return e?.[l] || e?.en || c?.evidenceText || "";
};

if (asFixPlan) {
  const L2 = lang === "zh" ? "zh" : "en";
  console.log(`# FIX_PLAN — ${report.finalUrl}`);
  console.log(`\nScore: ${report.score ?? "n/a (blocked)"}/100 · Stack: ${report.stack}`);
  if (report.caps?.length) console.log(`Hard caps applied: ${report.caps.map((c) => `${c.reason} -> max ${c.limit}`).join("; ")}`);
  if (STACK_HINTS[report.stack]) console.log(`\nStack note (${report.stack}): ${STACK_HINTS[report.stack]}`);
  console.log(`\nVerdict: ${report.actionPlan.verdict.title[L2]} — ${report.actionPlan.verdict.reason[L2]}`);
  console.log(`Site type: ${report.siteType.label[L2]} · Design score: ${report.design.score ?? "n/a"}/100 (${report.design.mode})`);
  console.log(`\n## Fix in this order (P0 -> P1 -> P2)\n`);
  const planItems = [...report.actionPlan.tiers.P0, ...report.actionPlan.tiers.P1, ...report.actionPlan.tiers.P2];
  planItems.forEach((c, i) => {
    console.log(`${i + 1}. [${c.tier}/${c.source}] ${c.title[L2]} — evidence: ${evText(c, L2)}`);
    console.log(`   Fix: ${c.fix[L2]} (est. ${c.effortHours}h)`);
    console.log(`   Verify: ${c.verify[L2]}`);
  });
  console.log(`\n## Prompt for your AI coding tool\n`);
  console.log("```text");
  console.log(`Fix the issues below on ${report.finalUrl} (stack: ${report.stack}, site type: ${report.siteType.type}). Work in P0 -> P1 -> P2 order, show the diff for each, and do not change visible copy meaning. After fixing, re-run: node bin/seo-audit.mjs ${report.finalUrl} --md`);
  planItems.slice(0, 15).forEach((c, i) => console.log(`${i + 1}. [${c.tier}] ${c.title.en}: ${evText(c, "en")}. ${c.fix.en} Verify: ${c.verify.en}`));
  console.log("```");
  process.exit(0);
}

const L = lang === "zh" ? "zh" : "en";
const t = {
  en: { score: "SEO score", dims: "Dimensions", fix: "Fix first (by lost points)", all: "All checks", unknown: "checks could not be verified on this fetch path and were excluded from scoring" },
  zh: { score: "SEO 總分", dims: "各維度", fix: "優先修復（依扣分排序）", all: "全部檢查", unknown: "項檢查在此抓取路徑無法驗證，已排除計分" },
}[L];
const icon = { pass: "✓", warn: "!", fail: "✗", unknown: "?" };

function printCrawl(r) {
  const L = lang === "zh" ? "zh" : "en";
  if (asJson) { console.log(JSON.stringify(r, null, 2)); return; }
  const md = asMd;
  const h = (t) => console.log(md ? `\n## ${t}\n` : `\n${t}:`);
  console.log(md ? `# Site crawl — ${r.homeUrl}` : `\nSite crawl — ${r.homeUrl}`);
  console.log(L === "zh"
    ? `發現 ${r.totalDiscovered} 頁、檢測 ${r.auditedPages} 頁（${r.discovery} 探索）、平均 ${r.averageScore}/100、最低 ${r.minScore}、最高 ${r.maxScore}、耗時 ${Math.round(r.elapsedMs / 100) / 10}s`
    : `Discovered ${r.totalDiscovered} pages, audited ${r.auditedPages} (${r.discovery}), average ${r.averageScore}/100, min ${r.minScore}, max ${r.maxScore}, ${Math.round(r.elapsedMs / 100) / 10}s`);
  console.log(r.scope.note[L]);
  if (r.security) {
    console.log(`${L === "zh" ? "安全分" : "Security score"}: ${r.security.score}/100 — ${r.security.boundary[L]}`);
    console.log(L === "zh"
      ? `混合內容 ${r.security.mixedContentPages} 頁、表單不安全傳送 ${r.security.insecureFormPages} 頁`
      : `Mixed content on ${r.security.mixedContentPages} page(s), insecure forms on ${r.security.insecureFormPages} page(s)`);
  }
  h(L === "zh" ? "最差的頁面" : "Worst pages");
  for (const p of r.worstPages) console.log(`- ${p.score}/100 ${p.url}`);
  if (r.failedPages.length) {
    h(L === "zh" ? "檢測失敗的頁面" : "Failed pages");
    for (const p of r.failedPages) console.log(`- ${p.error} ${p.url}`);
  }
  h(L === "zh" ? "最常見的問題" : "Most common issues");
  for (const i of r.issues.slice(0, 15)) {
    console.log(`- ${i.title[L]}: ${i.affectedPages} ${L === "zh" ? "頁" : "page(s)"} (fail ${i.failPages} / warn ${i.warnPages}) e.g. ${i.exampleUrl}`);
  }
  h(L === "zh" ? "全站施工單（合併去重）" : "Merged fix plan (deduped)");
  for (const tier of ["P0", "P1", "P2"]) {
    for (const c of r.actionPlan.tiers[tier]) {
      console.log(`- [${tier}] ${c.title[L]} — ${L === "zh" ? "影響" : "affects"} ${c.affectedPages} ${L === "zh" ? "頁" : "page(s)"}, e.g. ${c.exampleUrl}`);
      console.log(`  ${c.fix[L]} (est. ${c.effortHours}h)`);
    }
  }
  console.log("");
}

function healthLines(L) {
  const lines = [];
  lines.push(`${L === "zh" ? "體質判定" : "Verdict"}: ${report.actionPlan.verdict.title[L]} — ${report.actionPlan.verdict.reason[L]}`);
  lines.push(`${L === "zh" ? "站型" : "Site type"}: ${report.siteType.label[L]} (${report.siteType.confidence}) · ${L === "zh" ? "設計分數" : "Design score"}: ${report.design.score ?? "—"}/100 (${report.design.mode})`);
  if (report.scope?.note) lines.push(report.scope.note[L]);
  lines.push(`${L === "zh" ? "流量承接體質" : "Traffic readiness"}: ${report.trafficReadiness.score}/100`);
  if (report.security) {
    lines.push(`${L === "zh" ? "安全分" : "Security score"}: ${report.security.score}/100 — ${report.security.boundary[L]}`);
    for (const c of report.security.checks.filter((x) => x.status !== "pass")) {
      lines.push(`- ${c.title[L]}: ${evText(c, L)}`);
    }
  }
  lines.push(report.monetization.gate.pass
    ? (L === "zh" ? "變現閘門：通過" : "Monetization gate: passed")
    : (L === "zh" ? "變現閘門：還沒過，先補基礎再掛廣告/分潤" : "Monetization gate: not yet — fix basics before ads/affiliate"));
  for (const r of report.monetization.gate.reasons) lines.push(`- ${r[L]}`);
  for (const path of report.monetization.paths) lines.push(`- ${path.title[L]}: ${path.placement[L]} (${path.warning[L]})`);
  return lines;
}

if (asMd) {
  console.log(`# SEO audit — ${report.finalUrl}\n`);
  console.log(report.blockedByWaf
    ? `**${L === "zh" ? "被 WAF/機器人防護擋下，無法評分。請改用本機 CLI 檢測。" : "Blocked by WAF/bot protection — no score. Run the local CLI instead."}**\n`
    : `**${t.score}: ${report.score}/100 (${report.grade} · ${gradeLabel(report.score, L)})** · stack: ${report.stack}\n`);
  if (report.caps?.length) console.log(`> Hard caps: ${report.caps.map((c) => `${c.reason} -> max ${c.limit}`).join("; ")}\n`);
  for (const line of healthLines(L)) console.log(line);
  console.log(`\n## ${L === "zh" ? "先改這三件" : "Fix these three first"}\n`);
  report.actionPlan.top3.forEach((c, i) => console.log(`${i + 1}. [${c.tier}] **${c.title[L]}** — ${evText(c, L)}\n   ${c.fix[L]} (est. ${c.effortHours}h)`));
  console.log(`## ${t.dims}\n`);
  for (const d of report.dimensions) console.log(`- ${d[L]}: ${d.score ?? "—"}/100 (weight ${d.weight}%)`);
  console.log(`\n## ${t.fix}\n`);
  report.priorities.forEach((c, i) => {
    console.log(`${i + 1}. ${icon[c.status]} **${c.title[L]}** — ${evText(c, L)}`);
    console.log(`   ${c.fix[L]}`);
  });
  console.log(`\n## ${t.all}\n`);
  for (const c of report.checks) console.log(`- ${icon[c.status]} ${c.title[L]}: ${evText(c, L)}`);
  if (report.unknownCount) console.log(`\n> ${report.unknownCount} ${t.unknown}.`);
} else {
  console.log(`\nSEO audit — ${report.finalUrl}`);
  if (report.blockedByWaf) console.log(L === "zh" ? "被 WAF/機器人防護擋下，無法評分（這不代表網站 SEO 差）。" : "Blocked by WAF/bot protection — no score (this says nothing about the site's SEO).");
  else console.log(`${t.score}: ${report.score}/100  (${report.grade} · ${gradeLabel(report.score, L)})  stack: ${report.stack}\n`);
  if (report.caps?.length) console.log(`Hard caps: ${report.caps.map((c) => `${c.reason} -> max ${c.limit}`).join("; ")}\n`);
  for (const d of report.dimensions) console.log(`  ${d[L].padEnd(28)} ${String(d.score ?? "—").padStart(3)}/100`);
  for (const line of healthLines(L)) console.log(line);
  console.log(`\n${L === "zh" ? "先改這三件" : "Fix these three first"}:`);
  report.actionPlan.top3.forEach((c, i) => {
    console.log(`  ${i + 1}. [${c.tier}] ${c.title[L]} — ${evText(c, L)}`);
    console.log(`     ${c.fix[L]} (est. ${c.effortHours}h)`);
  });
  console.log(`\n${t.fix}:`);
  report.priorities.slice(0, 10).forEach((c, i) => {
    console.log(`  ${i + 1}. ${icon[c.status]} ${c.title[L]} — ${evText(c, L)}`);
    console.log(`     ${c.fix[L]}`);
  });
  if (report.unknownCount) console.log(`\n(${report.unknownCount} ${t.unknown})`);
  console.log("");
}
