#!/usr/bin/env node
// seo-audit CLI — zero dependencies, Node >= 18
// Usage: node bin/seo-audit.mjs <url> [--lang en|zh] [--json] [--md] [--fix-plan] [--rendered metrics.json]
import { lookup } from "node:dns/promises";
import { auditUrl, isPrivateIp } from "../src/fetch-audit.js";
import { crawlSite } from "../src/crawl.js";
import { gradeLabel } from "../src/audit-core.js";
import { mergeRenderedMetrics } from "../src/health.js";
import { compareReports } from "../src/compare.js";
import { fetchPageSpeed } from "../src/pagespeed.js";
import { fetchCrux } from "../src/crux.js";
import { fetchSafeBrowsing, safeBrowsingCheck } from "../src/safebrowsing.js";
import { checkEmailDns } from "../src/dns-checks.js";
import { buildActionPlan } from "../src/priority.js";
import { securityScore } from "../src/security.js";
import { auditRepo, parseRepoInput } from "../src/repo-audit.js";
import { parseSharePreview } from "../src/share-preview.js";
import { compareSites } from "../src/compare-sites.js";
import { fetchPage } from "../src/fetch-audit.js";
import { buildWebhookPayload, sendWebhook } from "../src/webhook.js";
import { checkSslExpiry } from "../src/ssl-check.js";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
// --compare old.json new.json: diff two saved JSON reports, no fetching.
if (args[0] === "--compare") {
  const langC = args.includes("--lang") ? args[args.indexOf("--lang") + 1]
    : (args.includes("--zh") ? "zh" : "en");
  const files = args.slice(1).filter((a) => !a.startsWith("--")
    && a !== args[args.indexOf("--lang") + 1]);
  if (files.length < 2) {
    console.error("Usage: seo-audit --compare old-report.json new-report.json [--lang en|zh] [--json]");
    process.exit(2);
  }
  const oldR = JSON.parse(readFileSync(files[0], "utf8"));
  const newR = JSON.parse(readFileSync(files[1], "utf8"));
  const diff = compareReports(oldR, newR);
  if (args.includes("--json")) { console.log(JSON.stringify(diff, null, 2)); process.exit(0); }
  const L = langC === "zh" ? "zh" : "en";
  console.log(L === "zh" ? `\n報告差異 — ${diff.url || ""}` : `\nReport diff — ${diff.url || ""}`);
  for (const s of diff.scores) {
    const d = s.delta === null ? "" : ` (${s.delta > 0 ? "+" : ""}${s.delta})`;
    console.log(`  ${s.label[L]}: ${s.before ?? "—"} -> ${s.after ?? "—"}${d}`);
  }
  const section = (title, items) => {
    console.log(`\n${title} (${items.length}):`);
    for (const i of items) console.log(`  - ${i.title[L]}${i.affectedPages ? ` (${i.affectedPages} ${L === "zh" ? "頁" : "pages"})` : ""}`);
  };
  section(L === "zh" ? "已修好" : "Fixed", diff.fixed);
  section(L === "zh" ? "新出現" : "New issues", diff.newIssues);
  section(L === "zh" ? "仍存在" : "Still open", diff.stillOpen);
  console.log("");
  process.exit(0);
}
// Standalone modes: --repo owner/repo | --share url | --pk urlA urlB
{
  const langS = args.includes("--zh") || args[args.indexOf("--lang") + 1] === "zh" ? "zh" : "en";
  const jsonS = args.includes("--json");
  const maybeWebhook = async (r) => {
    const hook = args.includes("--webhook")
      ? args[args.indexOf("--webhook") + 1] : process.env.WEBHOOK_URL;
    if (!hook) return;
    const prevPath = args.includes("--webhook-previous")
      ? args[args.indexOf("--webhook-previous") + 1] : null;
    const previous = prevPath ? JSON.parse(readFileSync(prevPath, "utf8")) : null;
    const result = await sendWebhook(hook,
      buildWebhookPayload(r, { previous }));
    console.error(result.ok
      ? `Webhook delivered (HTTP ${result.status}, attempt ${result.attempts}).`
      : `Webhook failed after ${result.attempts} attempts: ${result.error}`);
  };
  const printChecks = (title, score, checks, plan) => {
    if (jsonS) return;
    console.log(`\n${title}: ${score}/100`);
    for (const c of checks) {
      console.log(`  [${c.status}] ${c.title[langS]} — ${c.evidence[langS]}`);
      if (c.status !== "pass" && c.consequence) {
        console.log(`    ${langS === "zh" ? "不修會怎樣" : "If not fixed"}: ${c.consequence[langS]}`);
      }
    }
    if (plan) {
      for (const tier of ["P0", "P1", "P2"]) {
        for (const i of plan.tiers[tier]) {
          console.log(`- ${i.jobId} [${tier}] ${i.title[langS]}: ${i.fix[langS]}`);
        }
      }
    }
    console.log("");
  };
  try {
    if (args.includes("--repo")) {
      const input = args[args.indexOf("--repo") + 1];
      const r = await auditRepo(input, { deep: !args.includes("--basic"),
        token: process.env.GITHUB_TOKEN || null });
      await maybeWebhook(r);
      if (jsonS) console.log(JSON.stringify(r, null, 2));
      else { printChecks(r.repo.fullName, r.score, r.checks, r.actionPlan);
        console.log(r.boundary[langS]); }
      process.exit(0);
    }
    if (args.includes("--share")) {
      const target = args[args.indexOf("--share") + 1];
      const page = await fetchPage(target);
      const r = parseSharePreview(page.html, page.finalUrl);
      if (jsonS) console.log(JSON.stringify(r, null, 2));
      else {
        console.log(`\n${r.preview.title || "(no title)"}\n${r.preview.description || ""}\n${r.preview.image || "(no image)"}`);
        for (const i of r.issues) {
          console.log(`- ${i.title[langS]}: ${i.consequence[langS]} ${i.fix[langS]}`);
        }
        console.log("");
      }
      process.exit(0);
    }
    if (args.includes("--pk")) {
      const rest = args.slice(args.indexOf("--pk") + 1).filter((a) => !a.startsWith("--"));
      if (rest.length < 2) { console.error("Usage: seo-audit --pk <urlA> <urlB>"); process.exit(2); }
      const [a, b] = await Promise.all([auditUrl(rest[0]), auditUrl(rest[1])]);
      const r = compareSites(a, b);
      if (jsonS) console.log(JSON.stringify(r, null, 2));
      else {
        console.log(`\nA ${r.a.url}: SEO ${r.a.scores.seo} / ${langS === "zh" ? "設計" : "Design"} ${r.a.scores.design} / ${langS === "zh" ? "安全" : "Security"} ${r.a.scores.security}`);
        console.log(`B ${r.b.url}: SEO ${r.b.scores.seo} / ${langS === "zh" ? "設計" : "Design"} ${r.b.scores.design} / ${langS === "zh" ? "安全" : "Security"} ${r.b.scores.security}`);
        console.log(r.verdict[langS]);
        if (r.catchUp) console.log(`${langS === "zh" ? "先補這件" : "Catch-up fix"}: ${r.catchUp.title[langS]}`);
        console.log("");
      }
      process.exit(0);
    }
  } catch (err) {
    console.error(err?.message || err);
    process.exit(1);
  }
}
const url = args.find((a) => !a.startsWith("--"));
const lang = args.includes("--lang") ? args[args.indexOf("--lang") + 1] : (args.includes("--zh") ? "zh" : "en");
const asJson = args.includes("--json");
const asMd = args.includes("--md");
const asFixPlan = args.includes("--fix-plan");
const asCrawl = args.includes("--crawl");
const asPageSpeed = args.includes("--pagespeed");
const psiKey = args.includes("--psi-key")
  ? args[args.indexOf("--psi-key") + 1]
  : (process.env.GOOGLE_API_KEY || process.env.PSI_API_KEY
    || process.env.PAGESPEED_API_KEY || null);
const asCrux = args.includes("--crux") || asPageSpeed;
const asSafeBrowsing = args.includes("--safe-browsing");
const asDnsChecks = args.includes("--dns-checks");
const psiStrategy = args.includes("--psi-strategy")
  ? args[args.indexOf("--psi-strategy") + 1] : "mobile";
const maxPages = args.includes("--max-pages")
  ? Math.max(1, Math.min(2000, Number(args[args.indexOf("--max-pages") + 1]) || 500))
  : 500;

if (!url) {
  console.error("Usage: seo-audit <url> [--lang en|zh] [--json] [--md] [--fix-plan] [--crawl [--max-pages N]] [--rendered metrics.json] [--pagespeed] [--crux] [--safe-browsing] [--dns-checks] [--psi-key KEY] [--private|--public]");
  console.error("       seo-audit --compare old-report.json new-report.json [--lang en|zh] [--json]");
  process.exit(2);
}
const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;

// DNS-level SSRF guard for the CLI: block hostnames resolving to private IPs.
async function resolveCheck(hostname) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":")) return; // literal already checked
  const records = await lookup(hostname, { all: true });
  for (const r of records) {
    if (isPrivateIp(r.address, { dnsResolved: true })) throw new Error(`Hostname resolves to a private address (${r.address})`);
  }
}

const maybeWebhookMain = async (r) => {
  const hook = args.includes("--webhook")
    ? args[args.indexOf("--webhook") + 1] : process.env.WEBHOOK_URL;
  if (!hook) return;
  const prevPath = args.includes("--webhook-previous")
    ? args[args.indexOf("--webhook-previous") + 1] : null;
  const previous = prevPath ? JSON.parse(readFileSync(prevPath, "utf8")) : null;
  const result = await sendWebhook(hook, buildWebhookPayload(r, { previous,
    reportUrl: `https://seo-audit-skill.pages.dev/?url=${encodeURIComponent(r.finalUrl || r.homeUrl || target)}` }));
  console.error(result.ok
    ? `Webhook delivered (HTTP ${result.status}, attempt ${result.attempts}).`
    : `Webhook failed after ${result.attempts} attempts: ${result.error}`);
};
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
    await maybeWebhookMain(report);
    printCrawl(report);
    process.exit(0);
  }
  const intent = args.includes("--private") ? "private"
    : args.includes("--public") ? "public" : undefined;
  report = await auditUrl(target, { resolveCheck, intent });
  if (asPageSpeed) {
    try {
      report.pageSpeed = await fetchPageSpeed(report.finalUrl || target,
        { key: psiKey, strategy: psiStrategy });
    } catch (err) {
      report.pageSpeed = null;
      report.pageSpeedError = err?.message || String(err);
      if (!asJson) console.error(`PageSpeed: ${report.pageSpeedError}`);
    }
  }
  if (asCrux) {
    try {
      report.crux = await fetchCrux(report.finalUrl || target,
        { key: psiKey, formFactor: psiStrategy === "desktop" ? "DESKTOP" : "PHONE" });
    } catch (err) {
      report.crux = null;
      report.cruxError = err?.message || String(err);
      if (!asJson) console.error(`CrUX: ${report.cruxError}`);
    }
  }
  if (asSafeBrowsing) {
    try {
      report.safeBrowsing = await fetchSafeBrowsing(report.finalUrl || target,
        { key: psiKey });
      const item = safeBrowsingCheck(report.safeBrowsing);
      if (item && report.security) {
        report.security.checks = [...report.security.checks, item];
        report.security.score = securityScore(report.security.checks);
        report.actionPlan = buildActionPlan({
          report, designChecks: report.design?.checks || [],
          securityChecks: report.security.checks,
        });
      }
    } catch (err) {
      report.safeBrowsing = null;
      report.safeBrowsingError = err?.message || String(err);
      if (!asJson) console.error(`Safe Browsing: ${report.safeBrowsingError}`);
    }
  }
  if (asDnsChecks) {
    try {
      report.emailDns = await checkEmailDns(new URL(report.finalUrl || target).hostname);
    } catch (err) {
      report.emailDns = null;
      report.emailDnsError = err?.message || String(err);
      if (!asJson) console.error(`DNS checks: ${report.emailDnsError}`);
    }
  }
  if (args.includes("--ssl")) {
    try {
      report.ssl = await checkSslExpiry(new URL(report.finalUrl || target).hostname);
      if (!asJson) console.error(`SSL: ${report.ssl.note[lang === "zh" ? "zh" : "en"]}`);
    } catch (err) { report.ssl = null; }
  }
  await maybeWebhookMain(report);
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
    console.log(`${c.jobId || i + 1}. [${c.tier}/${c.source}] ${c.title[L2]} — evidence: ${evText(c, L2)}`);
    if (c.consequence) console.log(`   ${L2 === "zh" ? "不修會怎樣" : "If not fixed"}: ${c.consequence[L2]}`);
    console.log(`   Fix: ${c.fix[L2]} (est. ${c.effortHours}h)`);
    console.log(`   Verify: ${c.verify[L2]}`);
  });
  console.log(`\n## Prompt for your AI coding tool\n`);
  console.log("```text");
  console.log(`Fix the issues below on ${report.finalUrl} (stack: ${report.stack}, site type: ${report.siteType.type}). Work in P0 -> P1 -> P2 order, show the diff for each, and do not change visible copy meaning. After fixing, re-run: node bin/seo-audit.mjs ${report.finalUrl} --md`);
  planItems.slice(0, 15).forEach((c) => console.log(`${c.jobId || ""} [${c.tier}] ${c.title.en}: ${evText(c, "en")}. ${c.fix.en} Verify: ${c.verify.en} Report back by job id when done.`));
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
      console.log(`- ${c.jobId || ""} [${tier}] ${c.title[L]} — ${L === "zh" ? "影響" : "affects"} ${c.affectedPages} ${L === "zh" ? "頁" : "page(s)"}, e.g. ${c.exampleUrl}`);
      if (c.consequence) console.log(`  ${L === "zh" ? "不修會怎樣" : "If not fixed"}: ${c.consequence[L]}`);
      console.log(`  ${c.fix[L]} (est. ${c.effortHours}h)`);
    }
  }
  if (r.templateGroups?.length) {
    h(L === "zh" ? "版型分組（改一處修多頁）" : "Template groups (fix once, repair many pages)");
    for (const g of r.templateGroups) {
      console.log(`- ${g.pattern} — ${g.pageCount} ${L === "zh" ? "頁" : "pages"}, e.g. ${g.exampleUrl}`);
      for (const i of g.issues.slice(0, 5)) {
        console.log(`  · ${i.title[L]}: ${i.affectedPages} ${L === "zh" ? "頁" : "pages"}`);
      }
    }
  }
  if (r.siteAnalysis) {
    h(L === "zh" ? "全站發現" : "Whole-site findings");
    if (!r.siteAnalysis.findings.length) {
      console.log(L === "zh" ? "抽樣範圍內沒有發現壞連結、孤兒頁、重複標題等問題。" : "No broken links, orphans or duplicates within the sample.");
    }
    for (const f of r.siteAnalysis.findings) {
      console.log(`- ${f.title[L]} × ${f.count}`);
      for (const u of f.examples) console.log(`  · ${u}`);
      console.log(`  ${f.note[L]}`);
    }
    const d = r.siteAnalysis.linkDepth;
    console.log(L === "zh"
      ? `內鏈深度：最深 ${d.maxDepth} 次點擊，${d.reachablePages} 頁連得到，${d.unreachablePages} 頁抽樣內連不到。`
      : `Link depth: max ${d.maxDepth} clicks, ${d.reachablePages} reachable, ${d.unreachablePages} unreachable in sample.`);
    const ls = r.siteAnalysis.linkStructure;
    if (ls) {
      console.log(L === "zh"
        ? `內鏈結構（啟發式）：孤兒頁 ${ls.orphanPages} 頁、死路頁 ${ls.deadEndPages} 頁、hub 頁${ls.hub ? ` ${ls.hub.url}（連出 ${ls.hub.outlinks} 頁）` : "：抽樣內找不到"}。`
        : `Link structure (heuristic): ${ls.orphanPages} orphan(s), ${ls.deadEndPages} dead end(s), hub${ls.hub ? ` ${ls.hub.url} (${ls.hub.outlinks} outlinks)` : ": none in sample"}.`);
      console.log(ls.note[L]);
    }
    console.log(r.siteAnalysis.boundary[L]);
  }
  console.log("");
}

function pageSpeedLines(L) {
  const ps = report.pageSpeed;
  if (!ps) return [];
  const sec = (ms) => (ms === null ? "—" : `${Math.round(ms) / 1000}s`);
  const lines = [
    `${L === "zh" ? "PageSpeed 實測" : "PageSpeed measured"} (${ps.source}, ${ps.strategy}):`,
    `  ${L === "zh" ? "實驗室" : "Lab"}: ${L === "zh" ? "效能分" : "performance"} ${ps.lab.performanceScore ?? "—"}/100 · LCP ${sec(ps.lab.lcpMs)} · CLS ${ps.lab.cls ?? "—"} · INP ${ps.lab.inpMs ?? "—"}ms · TBT ${ps.lab.tbtMs ?? "—"}ms`,
    `  ${ps.lab.note[L]}`,
  ];
  if (ps.field.lcpMs !== null || ps.field.inpMs !== null) {
    lines.push(`  ${L === "zh" ? "真實使用者" : "Field"}: LCP ${sec(ps.field.lcpMs)} · CLS ${ps.field.cls ?? "—"} · INP ${ps.field.inpMs ?? "—"}ms (${ps.field.overallCategory || ""})`);
  }
  lines.push(`  ${ps.field.note[L]}`);
  return lines;
}

function healthLines(L) {
  const lines = [];
  if (report.intent) {
    lines.push(report.intent.note[L]);
    for (const sig of report.intent.signals) lines.push(`  - ${sig[L]}`);
  }
  if (report.designDirection?.summary) lines.push(report.designDirection.summary[L]);
  lines.push(`${L === "zh" ? "體質判定" : "Verdict"}: ${report.actionPlan.verdict.title[L]} — ${report.actionPlan.verdict.reason[L]}`);
  lines.push(`${L === "zh" ? "站型" : "Site type"}: ${report.siteType.label[L]} (${report.siteType.confidence}) · ${L === "zh" ? "設計分數" : "Design score"}: ${report.design.score ?? "—"}/100 (${report.design.mode})`);
  if (report.scope?.note) lines.push(report.scope.note[L]);
  lines.push(...pageSpeedLines(L));
  if (report.crux) {
    const c = report.crux;
    if (c.available) {
      lines.push(`CrUX ${L === "zh" ? "真實使用者" : "field"} (${c.source}, ${c.formFactor}): LCP ${c.lcpMs ?? "—"}ms · CLS ${c.cls ?? "—"} · INP ${c.inpMs ?? "—"}ms`);
      lines.push(`  ${c.period[L]}`);
    } else lines.push(`CrUX: ${c.note[L]}`);
  }
  if (report.safeBrowsing) {
    lines.push(report.safeBrowsing.listed
      ? (L === "zh" ? "Safe Browsing：被列管（釣魚／惡意）— 見施工單 P0" : "Safe Browsing: LISTED (phishing/malware) — see P0 in the fix plan")
      : (L === "zh" ? "Safe Browsing：未被列管" : "Safe Browsing: not listed"));
  }
  if (report.siteTypeChecks?.checks?.length) {
    lines.push(L === "zh" ? "站型專屬檢查（不扣分）:" : "Site-type checks (no score deduction):");
    for (const c of report.siteTypeChecks.checks) {
      lines.push(`  [${c.status}] ${c.title[L]} — ${c.evidence[L]}`);
    }
  }
  if (report.emailDns) {
    const d = report.emailDns;
    lines.push(`SPF: ${d.spf.found ? d.spf.record : (L === "zh" ? "查不到" : "not found")} — ${d.spf.note[L]}`);
    lines.push(`DMARC: ${d.dmarc.found ? d.dmarc.record : (L === "zh" ? "查不到" : "not found")} — ${d.dmarc.note[L]}`);
  }
  if (report.trafficReadiness) lines.push(`${L === "zh" ? "流量承接體質" : "Traffic readiness"}: ${report.trafficReadiness.score}/100`);
  if (report.security) {
    lines.push(`${L === "zh" ? "安全分" : "Security score"}: ${report.security.score}/100 — ${report.security.boundary[L]}`);
    for (const c of report.security.checks.filter((x) => x.status !== "pass")) {
      lines.push(`- ${c.title[L]}: ${evText(c, L)}`);
    }
  }
  if (report.monetization) {
  lines.push(report.monetization.gate.pass
    ? (L === "zh" ? "變現閘門：通過" : "Monetization gate: passed")
    : (L === "zh" ? "變現閘門：還沒過，先補基礎再掛廣告/分潤" : "Monetization gate: not yet — fix basics before ads/affiliate"));
  for (const r of report.monetization.gate.reasons) lines.push(`- ${r[L]}`);
  for (const path of report.monetization.paths) lines.push(`- ${path.title[L]}: ${path.placement[L]} (${path.warning[L]})`);
  }
  if (report.growth) {
    lines.push(`${report.growth.title[L]}: ${report.growth.note[L]}`);
    report.growth.items.forEach((it, i) =>
      lines.push(`  G${i + 1}. [${L === "zh" ? "人工" : "manual"}] ${it.title[L]} — ${it.body[L]}`));
  }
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
  report.actionPlan.top3.forEach((c) => console.log(`${c.jobId || ""} [${c.tier}] **${c.title[L]}** — ${evText(c, L)}\n   ${c.fix[L]} (est. ${c.effortHours}h)`));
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
  report.actionPlan.top3.forEach((c) => {
    console.log(`  ${c.jobId || ""} [${c.tier}] ${c.title[L]} — ${evText(c, L)}`);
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
