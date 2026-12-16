// compare.js — diff two audit reports (single-page or site-crawl):
// score movement plus new / fixed / still-open issues. Pure function,
// zero dependencies. Issue identity is the check id, so the same
// engine re-run after fixes shows exactly what got fixed.

function issueSet(report) {
  const map = new Map();
  const add = (id, title, extra = {}) => {
    if (!id || map.has(id)) return;
    map.set(id, { id, title: title || { en: id, zh: id }, ...extra });
  };
  if (!report) return map;
  if (report.kind === "site-crawl") {
    for (const i of report.issues || []) {
      add(i.id, i.title, { affectedPages: i.affectedPages });
    }
    return map;
  }
  for (const c of report.checks || []) {
    if (c.status === "fail" || c.status === "warn") add(c.id, c.title);
  }
  for (const c of report.design?.checks || []) {
    if (c.status === "fail" || c.status === "warn") add(c.id, c.title);
  }
  for (const c of report.security?.checks || []) {
    if (c.status === "fail" || c.status === "warn") add(c.id, c.title);
  }
  // Stored web summaries keep a compact issue list instead of checks.
  for (const i of report.issueList || []) add(i.id, i.title);
  return map;
}

function scoreRows(oldR, newR) {
  const defs = oldR?.kind === "site-crawl" || newR?.kind === "site-crawl"
    ? [
        ["seo", { en: "SEO (average)", zh: "SEO（平均）" }, (r) => r?.averageScore],
        ["seo-min", { en: "SEO (lowest page)", zh: "SEO（最低頁）" }, (r) => r?.minScore],
        ["security", { en: "Security", zh: "安全" }, (r) => r?.security?.score],
      ]
    : [
        ["seo", { en: "SEO", zh: "SEO" }, (r) => r?.score],
        ["design", { en: "Design", zh: "設計" }, (r) => r?.design?.score ?? r?.designScore],
        ["security", { en: "Security", zh: "安全" }, (r) => r?.security?.score ?? r?.securityScore],
        ["traffic", { en: "Traffic readiness", zh: "流量承接" },
          (r) => r?.trafficReadiness?.score ?? r?.trafficScore],
      ];
  return defs.map(([id, label, get]) => {
    const before = typeof get(oldR) === "number" ? get(oldR) : null;
    const after = typeof get(newR) === "number" ? get(newR) : null;
    return {
      id, label, before, after,
      delta: before !== null && after !== null ? after - before : null,
    };
  }).filter((row) => row.before !== null || row.after !== null);
}

export function compareReports(oldReport, newReport) {
  const oldIssues = issueSet(oldReport);
  const newIssues = issueSet(newReport);
  const fixed = [...oldIssues.values()].filter((i) => !newIssues.has(i.id));
  const newFound = [...newIssues.values()].filter((i) => !oldIssues.has(i.id));
  const stillOpen = [...newIssues.values()].filter((i) => oldIssues.has(i.id));
  return {
    kind: "report-diff",
    url: newReport?.finalUrl || newReport?.homeUrl
      || oldReport?.finalUrl || oldReport?.homeUrl || null,
    scores: scoreRows(oldReport, newReport),
    fixed,
    newIssues: newFound,
    stillOpen,
  };
}
