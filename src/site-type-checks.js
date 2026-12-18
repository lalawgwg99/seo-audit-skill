// site-type-checks.js — checks that only make sense for one kind of
// site, opened automatically by detected type (or by strong on-page
// signals, e.g. a LocalBusiness block on any site). These never deduct
// from the SEO score: a non-commerce site is not punished for lacking
// product schema, and an applicable gap is shown as advice with a
// plain-language consequence, not a hidden penalty.

const has = (html, re) => re.test(html);
const C = (id, group, status, title, evidence, fix) =>
  ({ id, group, status, title, evidence, fix });

export function siteTypeChecks({ type = "other", html = "",
  robotsTxt = null, llmsTxt = null } = {}) {
  const h = String(html || "");
  const checks = [];
  const isCommerce = type === "commerce" || has(h, /"@type"\s*:\s*"Product"/);
  const isLocal = has(h, /"@type"\s*:\s*"(LocalBusiness|[A-Za-z]*Store|Restaurant|CafeOrCoffeeShop|HealthAndBeautyBusiness|AutomotiveBusiness)"/)
    || (has(h, /營業時間|opening hours/i) && has(h, /地址|address/i));
  const isContent = type === "content" || has(h, /<article\b/i);

  if (isCommerce) {
    const product = has(h, /"@type"\s*:\s*"Product"/);
    checks.push(C("st-product-schema", "commerce", product ? "pass" : "warn",
      { en: "Product structured data", zh: "商品結構化資料（Product schema）" },
      product
        ? { en: "Product schema found.", zh: "有找到 Product schema。" }
        : { en: "No Product schema on this page.", zh: "這頁沒有 Product schema。" },
      { en: "Add Product JSON-LD so search can show price/stock rich results.",
        zh: "加上 Product JSON-LD，搜尋結果才有機會顯示價格與庫存。" }));
    const price = has(h, /"price"\s*:/);
    checks.push(C("st-product-price", "commerce", price ? "pass" : "warn",
      { en: "Price + currency in offers markup", zh: "價格與幣別標記" },
      price
        ? { en: "offers.price present (currency checked separately).", zh: "offers 有價格標記。" }
        : { en: "No machine-readable price found.", zh: "找不到機器可讀的價格標記。" },
      { en: "Put price and priceCurrency inside offers; keep them in sync with the visible price.",
        zh: "把 price 與 priceCurrency 放進 offers，並和頁面顯示價格保持一致。" }));
    const avail = has(h, /"availability"\s*:/);
    checks.push(C("st-product-availability", "commerce", avail ? "pass" : "warn",
      { en: "Stock availability markup", zh: "庫存狀態標記" },
      avail
        ? { en: "availability present.", zh: "有 availability 標記。" }
        : { en: "No availability markup; sold-out items may still look buyable in search.",
            zh: "沒有庫存標記；賣完的商品在搜尋結果可能還像能買。" },
      { en: "Add offers.availability (InStock / OutOfStock) and update it with real stock.",
        zh: "加上 offers.availability（InStock／OutOfStock），並跟著真實庫存更新。" }));
  }

  if (isLocal) {
    const schema = has(h, /"@type"\s*:\s*"(LocalBusiness|[A-Za-z]*Store|Restaurant|CafeOrCoffeeShop|HealthAndBeautyBusiness|AutomotiveBusiness)"/);
    checks.push(C("st-local-schema", "local", schema ? "pass" : "warn",
      { en: "LocalBusiness structured data", zh: "店家結構化資料（LocalBusiness schema）" },
      schema
        ? { en: "LocalBusiness-type schema found.", zh: "有找到店家 schema。" }
        : { en: "Hours/address text found but no LocalBusiness schema.",
            zh: "頁面有營業時間／地址文字，但沒有店家 schema。" },
      { en: "Add LocalBusiness JSON-LD with name, address, phone and openingHours.",
        zh: "加上 LocalBusiness JSON-LD：店名、地址、電話、openingHours。" }));
    const hours = has(h, /openingHours/) || has(h, /營業時間/);
    checks.push(C("st-local-hours", "local", hours ? "pass" : "warn",
      { en: "Opening hours stated", zh: "營業時間有寫清楚" },
      hours
        ? { en: "Opening hours found on the page.", zh: "頁面有營業時間。" }
        : { en: "No opening hours found.", zh: "找不到營業時間。" },
      { en: "State opening hours in text and in openingHours markup; keep both identical to your map listing.",
        zh: "營業時間寫在文字裡也放進 openingHours 標記，並和地圖商家資訊保持一致。" }));
    const map = has(h, /(maps\.google\.|google\.com\/maps|maps\.app\.goo\.gl|openstreetmap\.org)/i);
    checks.push(C("st-local-map", "local", map ? "pass" : "warn",
      { en: "Map link present", zh: "地圖連結" },
      map
        ? { en: "A map link was found.", zh: "有地圖連結。" }
        : { en: "No map link found; customers must search the address themselves.",
            zh: "沒有地圖連結，客人要自己查地址。" },
      { en: "Link the address to your map listing so name/address/hours match everywhere.",
        zh: "把地址連到地圖商家頁，讓店名、地址、時間到處一致。" }));
  }

  if (isContent) {
    const author = has(h, /"author"\s*:/) || has(h, /作者|author/i);
    checks.push(C("st-content-author", "content", author ? "pass" : "warn",
      { en: "Author signal", zh: "作者訊號" },
      author
        ? { en: "Author information found.", zh: "有作者資訊。" }
        : { en: "No author named; readers and search cannot tell who stands behind this.",
            zh: "沒有署名作者，讀者和搜尋都看不出誰負責這篇。" },
      { en: "Name the author (text + Article author markup) and link an author/about page.",
        zh: "署名作者（文字＋Article author 標記），並連到作者或關於頁。" }));
    const aboutContact = has(h, /href\s*=\s*"[^"]*\/(about|contact)/i)
      || (has(h, /關於/) && has(h, /聯絡/));
    checks.push(C("st-content-about-contact", "content", aboutContact ? "pass" : "warn",
      { en: "About / contact trust signals", zh: "關於／聯絡信任訊號" },
      aboutContact
        ? { en: "About/contact links found.", zh: "有關於／聯絡連結。" }
        : { en: "No about/contact link found on this page.", zh: "這頁找不到關於／聯絡連結。" },
      { en: "Keep about and contact one click away; trust is a ranking-adjacent signal for content.",
        zh: "讓關於與聯絡一鍵可達；對內容站來說，信任感是重要訊號。" }));
    const structure = has(h, /<h2\b/i) && (has(h, /<time\b/i) || has(h, /datePublished/));
    checks.push(C("st-content-structure", "content", structure ? "pass" : "warn",
      { en: "Article structure (subheads + date)", zh: "文章結構（小標＋日期）" },
      structure
        ? { en: "Subheadings and a date found.", zh: "有小標和日期。" }
        : { en: "Missing subheadings or a visible date.", zh: "缺小標或看得到的日期。" },
      { en: "Use H2 subheads for sections and show publish/update dates.",
        zh: "用 H2 分段小標，並顯示發布／更新日期。" }));
  }

  // AI-search readiness applies to every site, always info-level:
  // these are emerging conventions, not ranking factors we can verify.
  checks.push(C("st-llms-txt", "ai", llmsTxt?.found ? "pass" : "info",
    { en: "llms.txt (optional, info only)", zh: "llms.txt（選配，僅資訊）" },
    llmsTxt?.found
      ? { en: `Present with ${llmsTxt.linkCount ?? 0} link(s). Google Search does not use it; other AI tools may.`, zh: `有放，含 ${llmsTxt.linkCount ?? 0} 個連結。Google 搜尋不使用，其他 AI 工具可能讀。` }
      : { en: "Absent. No penalty — Google states Search does not use llms.txt; other AI tools may read it. Optional.",
          zh: "沒有放。不扣分——Google 官方表示搜尋不使用 llms.txt，其他 AI 工具可能讀，屬選配。" },
    { en: "Optional only: a short llms.txt for AI tools that read it. It does not help Google Search.",
      zh: "純選配：放一份簡短 llms.txt 給會讀的 AI 工具，對 Google 搜尋沒有幫助。" }));
  const aiBots = ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "CCBot"];
  const blocked = typeof robotsTxt === "string"
    ? aiBots.filter((bot) => new RegExp(`user-agent:\\s*${bot}[\\s\\S]{0,200}?disallow:\\s*/\\s*(\\n|$)`, "i").test(robotsTxt))
    : [];
  checks.push(C("st-ai-crawlers", "ai", "info",
    { en: "AI crawler rules in robots.txt", zh: "robots.txt 的 AI 爬蟲規則" },
    blocked.length
      ? { en: `Blocked: ${blocked.join(", ")}. That is a choice — just make it on purpose.`,
          zh: `已擋下：${blocked.join("、")}。這是你的選擇，確認是有意擋的就好。` }
      : { en: "No AI crawler is fully blocked in robots.txt.",
          zh: "robots.txt 沒有全面擋下 AI 爬蟲。" },
    { en: "Decide deliberately: allowing AI search crawlers lets your content appear in AI answers; blocking protects content. Blocking training crawlers (e.g. Google-Extended) does not affect Search ranking.",
      zh: "刻意決定：放行 AI 搜尋爬蟲，內容才進得了 AI 答案；擋下則保護內容。擋訓練爬蟲（如 Google-Extended）不影響搜尋排名。" }));
  const citable = has(h, /<h2\b/i) && has(h, /<time\b|datePublished|dateModified/);
  checks.push(C("st-ai-citable", "ai", citable ? "pass" : "info",
    { en: "Clear structure (sections + dates)", zh: "清楚結構（分段＋日期）" },
    citable
      ? { en: "Section headings and dates help readers and machines understand this page.",
          zh: "有分段小標和日期，讀者和機器都比較容易理解這頁。" }
      : { en: "Clear H2 sections and visible dates make a page easier to understand.",
          zh: "清楚的 H2 分段和日期，讓頁面更容易被理解。" },
    { en: "Answer the main question early, in plain text, under a clear heading.",
      zh: "主要問題的答案放前面、用白話寫、放在清楚的小標底下。" }));

  return {
    type,
    groups: [...new Set(checks.map((c) => c.group))],
    checks,
    note: {
      en: "Site-type checks open automatically for the detected type and never deduct from the SEO score. A different kind of site is not punished for lacking another type's markup.",
      zh: "站型專屬檢查依偵測到的站型自動開啟，永遠不扣分（SEO 分數不受影響）。不是這種站，就不會因為缺別種站的標記被扣分。",
    },
  };
}
