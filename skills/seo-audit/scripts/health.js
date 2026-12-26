// health.js — composition layer for the full-site health report.
// analyze() (audit-core) stays the SEO engine; this module enriches its
// report with design signals, site type, traffic readiness, the
// monetization gate and the P0/P1/P2 action plan. Used identically by
// the Pages Function, the CLI and the web page's proxy fallback, so every
// surface shows the same verdict for the same fetched page.
//
// Honesty rules baked in here:
// - Web/CLI static design checks are labelled "static estimate" — they
//   read HTML/CSS declarations, they do not render the page.
// - Rendered checks only appear when real headless-Chrome metrics are
//   merged in (bin/design-deep.mjs -> metrics.json -> web import).
// - No traffic numbers are ever guessed. trafficReadiness judges whether
//   the site can receive and measure traffic, not how much it gets.
//   Real GA/GSC numbers need the owner's OAuth grant (phase 2).

import { staticDesignSignals, analyzeRenderedMetrics, designScore } from "./design-signals.js";
import { classifySite, detectTracking, trafficReadiness, monetizationPlan } from "./site-type.js";
import { buildActionPlan } from "./priority.js";
import { securityChecks, securityScore, SECURITY_BOUNDARY } from "./security.js";
import { siteTypeChecks } from "./site-type-checks.js";
import { growthChecklist } from "./growth.js";
import { detectDesignDirection } from "./intent.js";
import { taiwanCheck } from "./subjects.js";

export function enrichReport(report, html, { cssTexts = [], scriptTexts = [], renderedMetrics = null, headers = {}, sensitive = null, httpsRedirect = null, robotsTxt = null, llmsTxt = null } = {}) {
  const designDirection = detectDesignDirection(html, cssTexts);
  const designAdjust = report.intent?.source !== "user"
    || report.intent?.mode !== "public";
  const staticChecks = staticDesignSignals(html, cssTexts, {
    dualTheme: designAdjust && designDirection.dualTheme
      && designDirection.confidence === "strong",
  });
  const renderedChecks = renderedMetrics ? analyzeRenderedMetrics(renderedMetrics) : [];
  const designChecks = [...renderedChecks, ...staticChecks];
  const siteType = classifySite(html, report.finalUrl || report.url || "");
  const tracking = detectTracking(html, scriptTexts);
  const privateMode = report.intent?.mode === "private";
  // Private/internal pages: no traffic, monetization or growth advice —
  // pushing visitors at a page with personal data is the opposite of
  // what it is for.
  const readiness = privateMode ? null : trafficReadiness(report, tracking);
  const monetization = privateMode ? null
    : monetizationPlan({ report, siteType, tracking, designChecks });
  const secChecks = securityChecks({
    headers, html, finalUrl: report.finalUrl || report.url || "",
    httpsRedirect, sensitive,
  });
  if (privateMode) {
    const pii = report.intent.pii || { phones: 0, addresses: 0 };
    const hits = pii.phones + pii.addresses;
    secChecks.push({
      id: "pii-exposure", source: "security",
      status: hits > 0 ? "warn" : "pass", severity: "critical",
      title: { en: "Personal data on a reachable page", zh: "可連到的頁面上有個資" },
      evidence: {
        en: hits > 0
          ? `Heuristic count: ${pii.phones} phone-like, ${pii.addresses} address-like pattern(s). Anyone with the link can read them; noindex only keeps search engines out. Values are not copied into this report.`
          : "No phone/address shapes detected (heuristic).",
        zh: hits > 0
          ? `啟發式計數：電話型 ${pii.phones} 處、地址型 ${pii.addresses} 處。拿到連結的人都看得到，noindex 只擋搜尋引擎。本報告不複製內容。`
          : "未偵測到電話／地址型態（啟發式）。",
      },
      evidenceText: hits > 0 ? `電話型 ${pii.phones} 處、地址型 ${pii.addresses} 處` : "未偵測到個資型態",
      fix: {
        en: "Keep noindex. Put the page behind login or an unguessable link, and clear old data on a schedule. Do not add sitemap/OG/structured data to this page.",
        zh: "保持 noindex。頁面加登入或不可猜的連結，舊資料定期清掉。不要給這頁加 sitemap／OG／結構化資料。",
      },
      verify: { en: "Re-run in private mode; exposure warning should be gone or accepted.", zh: "用隱私模式重測；外露提醒消失或已確認接受。" },
      effortHours: 1,
    });
  }
  const actionPlan = buildActionPlan({ report, designChecks, securityChecks: secChecks });

  return {
    ...report,
    // Taiwan font check re-run with same-origin CSS in hand (analyze
    // only saw the HTML). Probe result carried over, never re-fetched.
    taiwan: report.taiwan && cssTexts.length
      ? taiwanCheck(html, {
          finalUrl: report.finalUrl || report.url || "",
          ogImageProbe: report.taiwan.ogImageProbe ?? undefined,
          cssText: cssTexts.join("\n"),
        })
      : report.taiwan ?? null,
    reportVersion: 2,
    // Single-page scope, stated in every report: checks describe the
    // audited URL (plus its same-origin CSS/JS), never the whole site.
    scope: {
      singlePage: true,
      url: report.finalUrl || report.url || null,
      scriptsScanned: tracking.scriptsScanned ?? 0,
      note: {
        en: "Scope: this page only (+ its same-origin CSS/JS). Other pages may differ.",
        zh: "範圍：只看這一頁（＋同源 CSS／JS）。其他頁可能不同。",
      },
    },
    design: {
      mode: renderedMetrics ? "rendered+static" : "static",
      score: designScore(designChecks),
      staticScore: designScore(staticChecks),
      renderedScore: renderedMetrics ? designScore(renderedChecks) : null,
      checks: designChecks,
      rendered: renderedMetrics
        ? {
            url: renderedMetrics.url || null,
            capturedAt: renderedMetrics.capturedAt || null,
            viewports: (renderedMetrics.viewports || []).map((v) => ({
              width: v.width, height: v.height, label: v.label || null,
              screenshot: v.screenshot || null, overflowX: v.overflowX,
            })),
          }
        : null,
    },
    siteType,
    siteTypeChecks: privateMode ? null : siteTypeChecks({ type: siteType.type, html, robotsTxt, llmsTxt }),
    tracking,
    trafficReadiness: readiness,
    security: {
      score: securityScore(secChecks),
      checks: secChecks,
      boundary: SECURITY_BOUNDARY,
    },
    monetization,
    growth: privateMode ? null : growthChecklist(siteType.type),
    designDirection,
    actionPlan,
  };
}

// Merge imported deep-render metrics into an existing enriched report and
// recompute the parts that depend on design checks (action plan + gate).
// Works without the page HTML (the web page imports metrics after an API
// audit): static checks, site type and tracking are kept from the report.
// The SEO score itself never changes: design is reported alongside it,
// style-only findings never touch any hard score.
export function mergeRenderedMetrics(report, renderedMetrics) {
  const renderedChecks = analyzeRenderedMetrics(renderedMetrics);
  const staticChecks = (report.design?.checks || []).filter((c) => c.source === "static");
  const designChecks = [...renderedChecks, ...staticChecks];
  const monetization = monetizationPlan({
    report, siteType: report.siteType, tracking: report.tracking, designChecks,
  });
  const actionPlan = buildActionPlan({ report, designChecks });
  return {
    ...report,
    design: {
      mode: "rendered+static",
      score: designScore(designChecks),
      staticScore: designScore(staticChecks),
      renderedScore: designScore(renderedChecks),
      checks: designChecks,
      rendered: {
        url: renderedMetrics.url || null,
        capturedAt: renderedMetrics.capturedAt || null,
        viewports: (renderedMetrics.viewports || []).map((v) => ({
          width: v.width, height: v.height, label: v.label || null,
          screenshot: v.screenshot || null, overflowX: v.overflowX,
        })),
      },
    },
    monetization,
    actionPlan,
  };
}
