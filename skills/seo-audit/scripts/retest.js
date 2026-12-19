// Retest diff — the closing step of the fix loop.
// Compare two audit reports (before / after a fix) and say plainly:
// scores moved how much, what got fixed, what is still open (needs a
// human), what newly appeared. Pure functions, no fetching here; the
// CLI and the web page both feed it reports they already have.

export function issueListOf(report) {
  if (!report) return [];
  if (Array.isArray(report.issueList)) return report.issueList;
  return [...(report.checks || []), ...(report.design?.checks || []),
    ...(report.security?.checks || [])]
    .filter((c) => c.status === "fail" || c.status === "warn")
    .map((c) => ({ id: c.id, title: c.title }));
}

const scoreOf = (report, key) => {
  const v = key === "seo" ? report?.score
    : key === "design" ? report?.design?.score
    : report?.security?.score;
  return typeof v === "number" ? v : null;
};

export function diffReports(before, after) {
  const scores = {};
  for (const key of ["seo", "design", "security"]) {
    const b = scoreOf(before, key), a = scoreOf(after, key);
    scores[key] = (b === null || a === null) ? null
      : { before: b, after: a, delta: a - b };
  }
  const prevList = issueListOf(before), curList = issueListOf(after);
  const curIds = new Set(curList.map((i) => i.id));
  const prevIds = new Set(prevList.map((i) => i.id));
  const fixed = prevList.filter((i) => !curIds.has(i.id));
  const still = curList.filter((i) => prevIds.has(i.id));
  const fresh = curList.filter((i) => !prevIds.has(i.id));
  return {
    scores, fixed, still, fresh,
    fixedCount: fixed.length,
    manualRemaining: still.length + fresh.length,
  };
}

const LABEL = {
  zh: { seo: "SEO", design: "設計", security: "安全" },
  en: { seo: "SEO", design: "Design", security: "Security" },
};

export function formatRetest(diff, { lang = "zh", note = null } = {}) {
  const L = lang === "en" ? "en" : "zh";
  const t = L === "en" ? {
    head: "Retest — before / after",
    fixed: (n) => `Fixed: ${n}`,
    still: (n) => `Still open (needs a human): ${n}`,
    fresh: (n) => `Newly appeared: ${n}`,
    none: "none",
  } : {
    head: "複測對照（修前 / 修後）",
    fixed: (n) => `修好：${n} 件`,
    still: (n) => `仍存在（要人工處理）：${n} 件`,
    fresh: (n) => `新出現：${n} 件`,
    none: "無",
  };
  const title = (i) => i.title?.[L] || i.title?.en || i.id;
  const list = (label, items) =>
    `- ${label}${items.length ? "：" + items.map(title).join(L === "en" ? "; " : "、") : "：" + t.none}`;
  const scoreLine = ["seo", "design", "security"]
    .filter((k) => diff.scores[k])
    .map((k) => {
      const s = diff.scores[k];
      return `${LABEL[L][k]} ${s.before} → ${s.after} (${s.delta > 0 ? "+" : ""}${s.delta})`;
    }).join(" · ");
  const lines = [t.head];
  if (scoreLine) lines.push(scoreLine);
  lines.push(list(t.fixed(diff.fixedCount), diff.fixed));
  lines.push(list(t.still(diff.still.length), diff.still));
  lines.push(list(t.fresh(diff.fresh.length), diff.fresh));
  if (note) lines.push(note);
  return lines.join("\n");
}

// Honest next-step text: a PR that is not merged, or files not yet
// deployed, cannot show up in a live retest. Say so, and give the
// exact command / link to run once it is live.
export function retestInstructions({ siteUrl = null, lang = "zh" } = {}) {
  const L = lang === "en" ? "en" : "zh";
  const url = siteUrl || "<your-url>";
  const web = `https://seo-audit-skill.pages.dev/${L === "zh" ? "zh/" : ""}?url=${encodeURIComponent(url)}&retest=1`;
  return L === "en" ? [
    "Retest after the fix is live (PR merged + deployed). Until then a live retest still shows the old site — that is expected, not a failed fix.",
    `CLI: node bin/autofix.mjs . --site-url ${url} --retest`,
    `Web: ${web} (same browser shows the before/after diff)`,
    "Preview deploy? Point the retest at it: --retest-url <preview-url>",
  ] : [
    "修復上線後再複測（PR 合併＋部署完成）。在此之前複測看到的還是舊站，這是正常的，不代表沒修好。",
    `CLI：node bin/autofix.mjs . --site-url ${url} --retest`,
    `網頁：${web}（同一台裝置會顯示修前/修後對照）`,
    "有預覽部署網址可直接測：--retest-url <預覽網址>",
  ];
}
