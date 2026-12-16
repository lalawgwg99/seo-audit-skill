// gsc-opportunities.js — opportunity pages from Search Console data
// the owner authorised: high impressions with low CTR, and
// striking-distance queries (position 8–20, one push from page one).
// Pure analysis; the CLI fetches with the user's own OAuth grant and
// data never leaves their machine.

export function gscOpportunities(rows, { minImpressions = 100 } = {}) {
  const norm = (rows || []).map((r) => ({
    page: r.keys?.[0] || null,
    query: r.keys?.[1] || null,
    clicks: r.clicks ?? 0,
    impressions: r.impressions ?? 0,
    ctr: r.ctr ?? 0,
    position: r.position ?? null,
  }));
  const strikingDistance = norm
    .filter((r) => r.position !== null && r.position >= 8 && r.position <= 20
      && r.impressions >= minImpressions)
    .sort((a, b) => b.impressions - a.impressions)
    .map((r) => ({ ...r, advice: {
      en: "Ranking on page 2 — strengthen this page (title, internal links, depth) to push onto page 1.",
      zh: "排在第二頁——強化這頁（標題、內部連結、內容深度），推上第一頁。",
    } }));
  const lowCtr = norm
    .filter((r) => r.impressions >= minImpressions && r.position !== null
      && r.position <= 10 && r.ctr < 0.02)
    .sort((a, b) => b.impressions - a.impressions)
    .map((r) => ({ ...r, advice: {
      en: "Many people see it, few click — rewrite the title/description to match what searchers want.",
      zh: "很多人看到、很少人點——改標題和描述，對準搜尋者想看的。",
    } }));
  return {
    rowsAnalysed: norm.length,
    strikingDistance: strikingDistance.slice(0, 20),
    lowCtr: lowCtr.slice(0, 20),
    note: {
      en: "From your own Search Console data (last 28 days by default). Nothing was uploaded anywhere.",
      zh: "來自你自己的 Search Console 資料（預設過去 28 天）。資料沒有上傳到任何地方。",
    },
  };
}
