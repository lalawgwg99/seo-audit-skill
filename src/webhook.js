// webhook.js — POST audit results to a user-chosen URL (Slack /
// Discord / their own system). Payload is documented in README and
// never contains keys or tokens. Retries twice with a short backoff;
// each attempt times out at 10s. Failure is reported, never silent.

export function buildWebhookPayload(report, { previous = null,
  reportUrl = null } = {}) {
  const scores = report.kind === "site-crawl"
    ? { average: report.averageScore, security: report.security?.score ?? null }
    : report.kind === "repo-audit"
      ? { repo: report.score }
      : { seo: report.score ?? null, design: report.design?.score ?? null,
          security: report.security?.score ?? null };
  const prevScores = previous ? buildWebhookPayload(previous).scores : null;
  const changes = prevScores
    ? Object.fromEntries(Object.entries(scores).map(([k, v]) => [k,
        v !== null && prevScores[k] !== null && prevScores[k] !== undefined
          ? v - prevScores[k] : null]))
    : null;
  const p0 = (report.actionPlan?.tiers?.P0 || []).map((i) => ({
    jobId: i.jobId || null, id: i.id, title: i.title,
  }));
  const prevP0Ids = new Set((previous?.actionPlan?.tiers?.P0 || []).map((i) => i.id));
  return {
    event: "site-health.audit-complete",
    version: 1,
    kind: report.kind || "single-page",
    target: report.finalUrl || report.url || report.homeUrl
      || report.repo?.fullName || null,
    auditedAt: new Date().toISOString(),
    scores,
    changes,
    newP0: previous ? p0.filter((i) => !prevP0Ids.has(i.id)) : p0,
    p0Count: p0.length,
    reportUrl,
    // Slack/Discord-friendly one-liner (Discord uses "content",
    // Slack uses "text"; both included, harmless elsewhere).
    text: `Site health: ${report.finalUrl || report.homeUrl || report.repo?.fullName || "audit"} `
      + Object.entries(scores).map(([k, v]) => `${k} ${v ?? "—"}`).join(" · ")
      + (p0.length ? ` · P0 × ${p0.length}` : " · no P0"),
    content: undefined, // filled below to mirror text
  };
}

export async function sendWebhook(url, payload, { fetchImpl = fetch,
  retries = 2, timeoutMs = 10000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const body = JSON.stringify({ ...payload, content: payload.text });
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const resp = await fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json",
          "User-Agent": "seo-audit-skill webhook" },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (resp.ok) return { ok: true, status: resp.status, attempts: attempt + 1 };
      lastError = new Error(`HTTP ${resp.status}`);
      if (resp.status < 500) break; // client error: retrying will not help
    } catch (err) {
      lastError = err;
    }
    if (attempt < retries) await sleep(1000 * (attempt + 1));
  }
  return { ok: false, error: String(lastError?.message || lastError),
    attempts: retries + 1 };
}
