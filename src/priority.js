// priority.js — merge SEO checks and design checks into one action plan:
// P0 (stop the bleeding), P1 (fix next), P2 (polish), plus a plain-
// language verdict on whether this site is worth more investment.
// Zero dependencies, bilingual (en / zh-TW) output.
//
// Only fail/warn items enter the plan. Style-only design items are
// capped at P2: how a page looks never outranks whether it works.

import { consequenceFor } from "./consequences.js";

const SEVERITY_WEIGHT = { critical: 10, major: 6, minor: 3, info: 1 };
const STATUS_FACTOR = { fail: 1, warn: 0.5 };

// Rough effort estimates for SEO fixes, in hours. Deliberately coarse:
// they exist to rank work, not to quote a client.
function seoEffortHours(id) {
  if (id === "content-length" || id === "load-time") return 4;
  if (id === "json-ld" || id === "jsonld-visible") return 2;
  if (["sitemap", "robots-txt", "robots-meta", "canonical"].includes(id)) return 1;
  if (
    id === "title" || id === "h1" || id.startsWith("meta-")
    || id.startsWith("og-") || id === "twitter-card" || id === "lang"
  ) return 0.5;
  return 1;
}

function seoVerify(id) {
  return {
    en: `After fixing, re-run the audit and check that "${id}" turns pass.`,
    zh: `改完重跑一次檢測，確認「${id}」這一項變成 pass。`,
  };
}

function designVerify(id) {
  return {
    en: `After fixing, re-run the design check and confirm "${id}" turns pass on a real phone width.`,
    zh: `改完重跑設計檢測，並在手機寬度下確認「${id}」變成 pass。`,
  };
}

function impactOf(check, lost) {
  const base = (SEVERITY_WEIGHT[check.severity] ?? 3) * (STATUS_FACTOR[check.status] ?? 0);
  const total = base + (typeof lost === "number" && lost > 0 ? lost : 0);
  return Math.round(total * 100) / 100;
}

const OVERFLOW_IDS = new Set(["r-overflow", "d-overflow-risk"]);

function tierOf(item, score) {
  if (item.source === "style") return "P2";
  const isDesign = item.source === "design-static" || item.source === "design-rendered";
  if (item.source === "security" && item.id === "sec-sensitive-files" && item.status === "fail") return "P0";
  if (item.status === "fail" && item.severity === "critical") return "P0";
  if (isDesign && OVERFLOW_IDS.has(item.id) && item.status === "fail") return "P0";
  if (
    typeof score === "number" && score < 55 && item.status === "fail"
    && (item.severity === "critical" || item.severity === "major")
  ) return "P0";
  if (item.status === "fail" && item.severity === "major") return "P1";
  if (item.status === "warn" && item.severity === "critical") return "P1";
  if (isDesign && item.status === "fail") return "P1"; // design hard fail
  return "P2";
}

const VERDICTS = {
  blocked: {
    title: { en: "Cannot judge yet — site is blocked", zh: "還判斷不了——網站被擋住了" },
    reason: {
      en: "Our fetcher was blocked or got no score, so any verdict would be guessing. Check the site loads normally, then re-run.",
      zh: "檢測被擋下或沒有分數，這時候下判斷只是瞎猜。先確認網站正常開啟，再重跑一次。",
    },
  },
  "stop-bleeding": {
    title: { en: "Stop the bleeding first", zh: "先止血" },
    reason: {
      en: "A fatal problem is capping this site or the score is very low. Fix the P0 items before spending on anything else.",
      zh: "有致命問題壓著這個站，或分數太低。先修 P0，其他投入都先等一等。",
    },
  },
  "fix-first": {
    title: { en: "Fix these first, then invest", zh: "先修好這些，再投入" },
    reason: {
      en: "The site has real problems worth fixing (P0 items or a score under 80). Clear them, then re-check before bigger investment.",
      zh: "這個站有值得修的真問題（有 P0 或分數低於 80）。先清掉，再重新檢測評估要不要加大投入。",
    },
  },
  "keep-investing": {
    title: { en: "Worth continuing to invest", zh: "值得繼續投" },
    reason: {
      en: "No fatal problems and a healthy score. Keep improving content and features; work through P1/P2 as polish.",
      zh: "沒有致命問題、分數也健康。繼續做內容與功能，P1／P2 當作打磨慢慢清。",
    },
  },
};

// buildActionPlan({ report, designChecks }) — report is the SEO audit
// report ({ score, caps, blockedByWaf, checks, priorities }); design
// checks are { id, source:"static"|"rendered", styleOnly, severity,
// status, evidence, title, fix, verify, effortHours }.
export function buildActionPlan({ report, designChecks = [], securityChecks = [] } = {}) {
  const score = report?.score ?? null;
  const caps = Array.isArray(report?.caps) ? report.caps : [];

  // SEO items: checks are the base; priorities carry the lost points.
  const lostById = new Map(
    (Array.isArray(report?.priorities) ? report.priorities : [])
      .map((p) => [p.id, p.lost]),
  );
  const seoChecks = (Array.isArray(report?.checks) && report.checks.length > 0
    ? report.checks
    : Array.isArray(report?.priorities) ? report.priorities : []
  ).filter((c) => c.status === "fail" || c.status === "warn");

  const items = [];

  for (const check of seoChecks) {
    const lost = typeof check.lost === "number" ? check.lost : lostById.get(check.id);
    items.push({
      id: check.id,
      source: "seo",
      status: check.status,
      severity: check.severity,
      title: check.title || { en: check.id, zh: check.id },
      evidence: check.evidence || "",
      evidenceText: typeof check.evidence === "string" ? check.evidence : (check.evidence?.zh || ""),
      fix: check.fix || { en: "", zh: "" },
      verify: seoVerify(check.id),
      effortHours: seoEffortHours(check.id),
      impact: impactOf(check, lost),
      consequence: consequenceFor(check.id),
    });
  }

  for (const check of Array.isArray(designChecks) ? designChecks : []) {
    if (check.status !== "fail" && check.status !== "warn") continue;
    const source = check.styleOnly
      ? "style"
      : check.source === "rendered" ? "design-rendered" : "design-static";
    items.push({
      id: check.id,
      source,
      status: check.status,
      severity: check.severity,
      title: check.title || { en: check.id, zh: check.id },
      evidence: check.evidence || "",
      evidenceText: check.evidenceText || (typeof check.evidence === "string" ? check.evidence : (check.evidence?.zh || "")),
      fix: check.fix || { en: "", zh: "" },
      verify: check.verify || designVerify(check.id),
      effortHours: typeof check.effortHours === "number" && check.effortHours > 0
        ? check.effortHours
        : 1,
      impact: impactOf(check, 0),
      consequence: consequenceFor(check.id),
    });
  }

  for (const check of Array.isArray(securityChecks) ? securityChecks : []) {
    if (check.status !== "fail" && check.status !== "warn") continue;
    items.push({
      id: check.id,
      source: "security",
      status: check.status,
      severity: check.severity,
      title: check.title || { en: check.id, zh: check.id },
      evidence: check.evidence || "",
      evidenceText: check.evidenceText || (typeof check.evidence === "string" ? check.evidence : (check.evidence?.zh || "")),
      fix: check.fix || { en: "", zh: "" },
      verify: check.verify || seoVerify(check.id),
      effortHours: typeof check.effortHours === "number" && check.effortHours > 0 ? check.effortHours : 0.5,
      impact: impactOf(check, 0),
      consequence: consequenceFor(check.id),
    });
  }

  const tiers = { P0: [], P1: [], P2: [] };
  for (const item of items) {
    item.tier = tierOf(item, score);
    tiers[item.tier].push(item);
  }
  // Inside a tier: best impact per hour first.
  for (const tier of Object.values(tiers)) {
    tier.sort((a, b) => (b.impact / b.effortHours) - (a.impact / a.effortHours)
      || b.impact - a.impact);
  }

  // Job ids (J01, J02, …) in execution order: the same id appears in
  // the report, the fix plan and the AI fix spec, so fixes can be
  // reported back item by item.
  let jobSeq = 0;
  for (const tier of ["P0", "P1", "P2"]) {
    for (const item of tiers[tier]) {
      jobSeq++;
      item.jobId = `J${String(jobSeq).padStart(2, "0")}`;
    }
  }

  // Strip internal ranking fields from the public item shape.
  const publicItem = ({ status, severity, ...rest }) => rest;
  const publicTiers = {
    P0: tiers.P0.map(publicItem),
    P1: tiers.P1.map(publicItem),
    P2: tiers.P2.map(publicItem),
  };

  const seen = new Set();
  const top3 = [];
  for (const item of [...publicTiers.P0, ...publicTiers.P1, ...publicTiers.P2]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    top3.push(item);
    if (top3.length === 3) break;
  }

  let level;
  if (report?.blockedByWaf || score === null) level = "blocked";
  else if (caps.length > 0 || score < 55) level = "stop-bleeding";
  else if (publicTiers.P0.length > 0 || score < 80) level = "fix-first";
  else level = "keep-investing";

  return {
    verdict: { level, title: VERDICTS[level].title, reason: VERDICTS[level].reason },
    top3,
    tiers: publicTiers,
    totalItems: items.length,
  };
}
