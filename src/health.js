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

export function enrichReport(report, html, { cssTexts = [], scriptTexts = [], renderedMetrics = null, headers = {}, sensitive = null, httpsRedirect = null, robotsTxt = null, llmsTxt = null } = {}) {
  const staticChecks = staticDesignSignals(html, cssTexts);
  const renderedChecks = renderedMetrics ? analyzeRenderedMetrics(renderedMetrics) : [];
  const designChecks = [...renderedChecks, ...staticChecks];
  const siteType = classifySite(html, report.finalUrl || report.url || "");
  const tracking = detectTracking(html, scriptTexts);
  const readiness = trafficReadiness(report, tracking);
  const monetization = monetizationPlan({ report, siteType, tracking, designChecks });
  const secChecks = securityChecks({
    headers, html, finalUrl: report.finalUrl || report.url || "",
    httpsRedirect, sensitive,
  });
  const actionPlan = buildActionPlan({ report, designChecks, securityChecks: secChecks });

  return {
    ...report,
    reportVersion: 2,
    // Single-page scope, stated in every report: checks describe the
    // audited URL (plus its same-origin CSS/JS), never the whole site.
    scope: {
      singlePage: true,
      url: report.finalUrl || report.url || null,
      scriptsScanned: tracking.scriptsScanned ?? 0,
      note: {
        en: "Scope: this single page only (its HTML plus the same-origin CSS/JS it loads). Tracking or affiliate links not detected here may still exist on other pages.",
        zh: "審查範圍：只看這一頁（頁面 HTML 加它載入的同源 CSS／JS）。本頁沒偵測到的追蹤碼或分潤連結，其他頁可能有。",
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
    siteTypeChecks: siteTypeChecks({ type: siteType.type, html, robotsTxt, llmsTxt }),
    tracking,
    trafficReadiness: readiness,
    security: {
      score: securityScore(secChecks),
      checks: secChecks,
      boundary: SECURITY_BOUNDARY,
    },
    monetization,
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
