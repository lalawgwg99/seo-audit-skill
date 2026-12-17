// growth.js — the three things this tool cannot check, said plainly.
// A high score means the plumbing is fine; it does not bring visitors.
// Content does that, and content quality is not something a rule-based
// checker can grade. So instead of scoring it, we list the manual work
// that usually matters next, tuned by site type. No traffic is ever
// promised and no numbers are invented.

const ARTICLES = {
  tool: {
    en: "Write how-to guides for the questions people search before using a tool like yours, and link each guide back to the tool.",
    zh: "寫「怎麼算、怎麼選」的教學文，回答人用工具前會搜的問題，文末連回工具。",
  },
  content: {
    en: "Pick the words readers actually search and write one article per question. One article, one answer — do not cram everything into a single post.",
    zh: "挑讀者真的會搜的詞寫文章，一篇回答一個問題，不要一篇塞全部。",
  },
  commerce: {
    en: "Write buying guides next to the product pages: how to choose the size, what differs between models. Product pages alone rarely answer a search.",
    zh: "商品頁之外寫選購指南：尺寸怎麼挑、型號差在哪。只靠商品頁，很難回答人的搜尋。",
  },
  divination: {
    en: "Write plain-language explainers (card meanings, hexagrams, signs). People find the article first, then come back to draw.",
    zh: "寫白話解說文：牌義、卦象、星座講給外行聽。人先搜到文章，才會回來抽。",
  },
  travel: {
    en: "Write destination guides that answer pre-trip searches: which month, what budget, how to plan the days.",
    zh: "寫目的地指南，回答出發前會搜的問題：幾月去、預算多少、行程怎麼排。",
  },
  other: {
    en: "Pick one clear topic and write for the questions people search about it. One article, one answer.",
    zh: "先定一個清楚主題，寫人會搜的問題，一篇回答一個。",
  },
};

const COMPARISONS = {
  tool: {
    en: "Write one comparison against similar tools: where yours differs and who it suits. People search \"X vs Y\" before they commit.",
    zh: "寫一篇跟同類工具的比較文，講清你哪裡不一樣、適合誰。人在決定前會搜「A 跟 B 差在哪」。",
  },
  content: {
    en: "Write one comparison against similar sites or books on your topic. Readers are choosing who to follow.",
    zh: "寫一篇跟同主題網站或書的比較文。讀者在挑要跟誰學。",
  },
  commerce: {
    en: "Write one model-or-retailer comparison with the date prices were checked, and let readers decide. Prices differ by channel; say so.",
    zh: "寫一篇型號或通路比較文，價格標查詢日期，講清差異讓人自己選。各通路售價不同，要寫明。",
  },
  divination: {
    en: "Write one comparison against other divination methods or sites: how yours works and who it suits.",
    zh: "寫一篇跟其他占卜方式或網站的比較文，講清你的玩法和適合誰。",
  },
  travel: {
    en: "Write one comparison that settles a real choice: city A vs B, which month, which airline. Decisions are what people search.",
    zh: "寫一篇幫人做決定的比較文：兩個城市、兩個月份、兩家航空選哪個。人搜的是決定，不是介紹。",
  },
  other: {
    en: "Write one comparison against your closest alternative: what differs and who each option suits.",
    zh: "寫一篇跟最接近的替代選項的比較文，講清差別和各自適合誰。",
  },
};

// growthChecklist(siteType) — siteType is the classifySite type string
// (tool / content / commerce / divination / travel / other). Unknown
// values fall back to "other" rather than guessing a niche.
export function growthChecklist(siteType) {
  const type = ARTICLES[siteType] ? siteType : "other";
  return {
    siteType: type,
    title: { en: "Growth checklist (manual work)", zh: "成長清單（要自己做的事）" },
    note: {
      en: "A high score is only the foundation. Traffic comes from content, and these three are things this tool cannot check or do for you. No one can promise they will bring visitors.",
      zh: "分數高只是地基，流量靠內容。這三件工具查不到、也代做不了，要你自己做。做了會不會有人來，沒人能保證。",
    },
    items: [
      {
        id: "growth-gsc-sitemap",
        manual: true,
        title: {
          en: "Submit your sitemap in Google Search Console",
          zh: "到 Google Search Console 提交 sitemap",
        },
        body: {
          en: "Search Console → Sitemaps → paste your sitemap.xml URL and submit. Without it, Google finds your pages only by following links, slowly.",
          zh: "Search Console → Sitemaps → 貼上 sitemap.xml 網址送出。沒提交，Google 只能靠連結慢慢找到你的頁面。",
        },
      },
      {
        id: "growth-search-articles",
        manual: true,
        title: {
          en: "Write articles for the words people search",
          zh: "寫針對搜尋詞的文章",
        },
        body: ARTICLES[type],
      },
      {
        id: "growth-comparison",
        manual: true,
        title: {
          en: "Write one comparison against the alternatives",
          zh: "寫一篇跟競品的比較文",
        },
        body: COMPARISONS[type],
      },
    ],
  };
}
