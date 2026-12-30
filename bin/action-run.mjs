#!/usr/bin/env node
// GitHub Action runner: audit one URL, write outputs + step summary,
// exit 1 when the gate fails. Inputs arrive as env vars from action.yml
// (never interpolated into shell), so a hostile URL cannot inject commands.
import { appendFileSync, writeFileSync } from "node:fs";
import { auditUrl } from "../src/fetch-audit.js";
import { evaluateReport, formatSummary } from "../src/github-action.js";

const url = process.env.AUDITGO_URL || "";
const minScore = Number(process.env.AUDITGO_MIN_SCORE || 80);
const failOnFatalCap = (process.env.AUDITGO_FAIL_ON_FATAL_CAP || "true") !== "false";
const reportPath = process.env.AUDITGO_REPORT_PATH || "auditgo-report.json";

if (!url) {
  console.error("::error::AuditGo: input `url` is required");
  process.exit(2);
}
if (!Number.isFinite(minScore) || minScore < 0 || minScore > 100) {
  console.error("::error::AuditGo: input `min-score` must be a number from 0 to 100");
  process.exit(2);
}

let report;
try {
  report = await auditUrl(url);
} catch (err) {
  console.error(`::error::AuditGo could not audit ${url}: ${err?.message || err}`);
  process.exit(1);
}

writeFileSync(reportPath, JSON.stringify(report, null, 2));
const result = evaluateReport(report, { minScore, failOnFatalCap });

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT,
    `score=${result.score ?? ""}\nreport-path=${reportPath}\n`);
}
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    formatSummary(report, { minScore }));
}

console.log(`AuditGo score ${result.score ?? "none"}/100 (minimum ${minScore}), ` +
  `fatal caps: ${result.caps.length}, report: ${reportPath}`);
if (!result.ok) {
  console.error(`::error::AuditGo gate failed: ${result.reasons.join("; ")}`);
  process.exit(1);
}
