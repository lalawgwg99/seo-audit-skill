// compare-sites.js — head-to-head (雙站 PK): two audit reports side by
// side, plain-language verdict on who wins where and the single fix
// that closes the gap fastest.

const subjects = (r) => ({
  seo: r.score ?? null,
  design: r.design?.score ?? null,
  security: r.security?.score ?? null,
});
const LABEL = {
  seo: { en: "SEO", zh: "SEO" },
  design: { en: "Design", zh: "設計" },
  security: { en: "Security", zh: "安全" },
};

export function compareSites(a, b) {
  const sa = subjects(a);
  const sb = subjects(b);
  const rows = ["seo", "design", "security"].map((key) => ({
    key, label: LABEL[key], a: sa[key], b: sb[key],
    winner: sa[key] === null || sb[key] === null ? null
      : sa[key] === sb[key] ? "tie" : sa[key] > sb[key] ? "a" : "b",
    diff: sa[key] !== null && sb[key] !== null ? Math.abs(sa[key] - sb[key]) : null,
  }));
  const total = (s) => ["seo", "design", "security"]
    .reduce((sum, k) => sum + (s[k] ?? 0), 0);
  const ta = total(sa);
  const tb = total(sb);
  const winner = ta === tb ? "tie" : ta > tb ? "a" : "b";
  const nameA = a.finalUrl || a.url || "A";
  const nameB = b.finalUrl || b.url || "B";
  const wins = rows.filter((r) => r.winner === "a").map((r) => r.label);
  const winsB = rows.filter((r) => r.winner === "b").map((r) => r.label);
  const loser = winner === "a" ? b : a;
  const catchUp = loser.actionPlan?.top3?.[0] || null;

  const verdict = {
    en: winner === "tie"
      ? `Dead heat on total score (${ta} vs ${tb}). ${wins.length ? `A leads on ${wins.map((w) => w.en).join(", ")}; ` : ""}${winsB.length ? `B leads on ${winsB.map((w) => w.en).join(", ")}.` : ""}`
      : `${winner === "a" ? nameA : nameB} wins overall (${Math.max(ta, tb)} vs ${Math.min(ta, tb)} across SEO/design/security).`,
    zh: winner === "tie"
      ? `總分平手（${ta} 對 ${tb}）。${wins.length ? `A 贏在${wins.map((w) => w.zh).join("、")}；` : ""}${winsB.length ? `B 贏在${winsB.map((w) => w.zh).join("、")}。` : ""}`
      : `${winner === "a" ? nameA : nameB} 總分獲勝（三科合計 ${Math.max(ta, tb)} 對 ${Math.min(ta, tb)}）。`,
  };
  return {
    kind: "site-pk",
    a: { url: nameA, scores: sa, total: ta },
    b: { url: nameB, scores: sb, total: tb },
    rows, winner, verdict,
    catchUp: catchUp ? {
      for: winner === "a" ? "b" : "a",
      jobId: catchUp.jobId || null,
      title: catchUp.title,
      consequence: catchUp.consequence || null,
      note: {
        en: "The single highest-priority fix for the trailing site — do this first to close the gap.",
        zh: "落後那站最優先的一件——先補這件，差距縮最快。",
      },
    } : null,
  };
}
