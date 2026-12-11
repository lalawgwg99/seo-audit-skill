// Affiliate / recommendation slots.
// Fill in YOUR OWN affiliate URLs after registering with each program.
// Empty url = the slot is not shown. Never paste someone else's affiliate
// link. Recommendations render only when the audit found a matching gap,
// and always with the disclosure line above them.
export const RECOMMENDATIONS = [
  {
    slot: "seo-tool",
    triggers: ["json-ld", "meta-description", "title", "content-length"],
    url: "", // e.g. SE Ranking / Mangools / Semrush affiliate URL
    name: { en: "Keyword & rank-tracking tool", zh: "關鍵字與排名追蹤工具" },
    blurb: {
      en: "This audit checks one page. A keyword tool shows what people search for and whether you rank for it.",
      zh: "這個檢測只看一頁；關鍵字工具能看大家在搜什麼、你有沒有排上去。",
    },
  },
  {
    slot: "wordpress-seo",
    triggers: ["canonical", "og-basic", "sitemap", "robots-txt"],
    url: "", // e.g. Rank Math affiliate URL (WordPress sites)
    name: { en: "WordPress SEO plugin", zh: "WordPress SEO 外掛" },
    blurb: {
      en: "On WordPress, an SEO plugin generates canonicals, sitemaps and social tags for you.",
      zh: "用 WordPress 的話，SEO 外掛能自動產生 canonical、sitemap 與社群標籤。",
    },
  },
  {
    slot: "hosting",
    triggers: ["load-time", "https"],
    url: "", // e.g. Hostinger / SiteGround affiliate URL
    name: { en: "Faster hosting", zh: "更快的虛擬主機" },
    blurb: {
      en: "If the server itself is slow or lacks HTTPS, better hosting fixes it at the root.",
      zh: "如果慢在伺服器本身或沒有 HTTPS，換好一點的主機從根本解決。",
    },
  },
  {
    slot: "analytics",
    triggers: ["internal-links", "content-length"],
    url: "", // e.g. Fathom Analytics affiliate URL
    name: { en: "Privacy-friendly analytics", zh: "重視隱私的網站分析" },
    blurb: {
      en: "You cannot improve what you do not measure. Lightweight analytics shows which pages earn traffic.",
      zh: "沒量測就沒辦法改善；輕量分析工具能看出哪些頁面真的帶來流量。",
    },
  },
];

export const CONTACT_EMAIL = "mumu9988@muse.ai";
