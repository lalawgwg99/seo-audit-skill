// GitHub Action gate logic: pure functions so CI behaviour is unit-tested
// without network. The runner (bin/action-run.mjs) does the fetching.

export function evaluateReport(report, { minScore = 80, failOnFatalCap = true } = {}) {
  const score = typeof report?.score === "number" && Number.isFinite(report.score)
    ? report.score
    : null;
  const caps = Array.isArray(report?.caps) ? report.caps : [];
  const reasons = [];
  if (score === null) {
    reasons.push("no score in the report (the page could not be audited)");
  } else if (score < minScore) {
    reasons.push(`score ${score} is below the minimum ${minScore}`);
  }
  if (failOnFatalCap && caps.length > 0) {
    const names = caps.map((c) => c.reason || `cap ${c.limit}`).join(", ");
    reasons.push(`fatal cap hit (${names})`);
  }
  return { ok: reasons.length === 0, score, caps, minScore, reasons };
}

export function formatSummary(report, { minScore = 80 } = {}) {
  const { ok, score, caps, reasons } = evaluateReport(report, { minScore });
  const url = report?.finalUrl || report?.url || "";
  const lines = [
    `## AuditGo website health check`,
    ``,
    url ? `- Page: ${url}` : null,
    `- Score: ${score === null ? "no score" : `${score}/100`} (minimum ${minScore})`,
    caps.length
      ? `- Fatal caps: ${caps.map((c) => `${c.reason || "cap"} (max ${c.limit})`).join(", ")}`
      : `- Fatal caps: none`,
    `- Result: ${ok ? "pass" : `fail — ${reasons.join("; ")}`}`,
    ``,
    `Full evidence-backed fix list: run the checker at https://audit.taicalc.com/ or read the JSON report artifact.`,
  ].filter((l) => l !== null);
  return lines.join("\n") + "\n";
}
