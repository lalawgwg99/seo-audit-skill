// audit-core.js — shared SEO audit engine (browser + Node, zero dependencies)
// analyze(html, ctx) -> { score, grade, dimensions[], checks[], priorities[] }
// ctx: { url, finalUrl, status, redirectCount, loadMs, htmlBytes,
//        robotsTxt: {found, text} | null, sitemap: {found, url} | null,
//        faviconFiles: { ico, appleTouch, manifest } | null (probed
//        icon files; per-part null = unverifiable, never penalised),
//        viaProxy: boolean }
// A check is pass | warn | fail | unknown. Unknown checks are excluded
// from the denominator so a limited fetch path never inflates or deflates
// the score silently; the report states how many checks were unknown.
// ctx.intent: "public" | "private" | undefined (auto-detect, see
// src/intent.js). Private mode skips search/share checks entirely.
import { detectIntent, intentNote, PRIVATE_SKIPPED_CHECKS, detectDesignDirection } from "./intent.js";
import { aiReadiness, leadCheck, taiwanCheck } from "./subjects.js";
import { buildLayoutMap } from "./layout-map.js";

export const DIMENSIONS = [
  { id: "crawl", weight: 30, en: "Crawlable & indexable", zh: "可抓取與可索引" },
  { id: "content", weight: 25, en: "Page structure & content", zh: "頁面結構與內容" },
  { id: "performance", weight: 20, en: "Performance & mobile", zh: "效能與行動體驗" },
  { id: "structured", weight: 15, en: "Structured data & trust", zh: "結構化資料與信任" },
  { id: "ai", weight: 10, en: "AI search & social readiness", zh: "AI 搜尋與社群就緒" },
];

// points = max points inside its dimension; dimension weights sum to 100.
// Weights are a calibrated heuristic (see docs/architecture.md), not a
// ranking formula. Every rule carries scope / severity / evidence_level:
// verified = directly observable fact, heuristic = widely used threshold,
// experimental = reported for information, never scored.
// Deliberately NOT checked (anti-inflation): meta keywords, keyword
// density, text-to-HTML ratio, forced single H1.
export const CHECK_DEFS = [
  { id: "https", dim: "crawl", points: 5, scope: "site", severity: "critical", evidence: "verified" },
  { id: "status", dim: "crawl", points: 6, scope: "page", severity: "critical", evidence: "verified" },
  { id: "redirects", dim: "crawl", points: 3, scope: "page", severity: "minor", evidence: "verified" },
  { id: "canonical", dim: "crawl", points: 5, scope: "page", severity: "major", evidence: "verified" },
  { id: "robots-meta", dim: "crawl", points: 5, scope: "page", severity: "critical", evidence: "verified" },
  { id: "robots-txt", dim: "crawl", points: 3, scope: "site", severity: "major", evidence: "verified" },
  { id: "sitemap", dim: "crawl", points: 3, scope: "site", severity: "major", evidence: "verified" },
  { id: "title", dim: "content", points: 5, scope: "page", severity: "major", evidence: "heuristic" },
  { id: "meta-description", dim: "content", points: 5, scope: "page", severity: "major", evidence: "heuristic" },
  { id: "h1", dim: "content", points: 3, scope: "page", severity: "major", evidence: "verified" },
  { id: "heading-order", dim: "content", points: 3, scope: "page", severity: "minor", evidence: "heuristic" },
  { id: "content-length", dim: "content", points: 4, scope: "page", severity: "major", evidence: "heuristic" },
  { id: "internal-links", dim: "content", points: 3, scope: "page", severity: "minor", evidence: "heuristic" },
  { id: "link-text", dim: "content", points: 2, scope: "page", severity: "minor", evidence: "heuristic" },
  { id: "load-time", dim: "performance", points: 3, scope: "page", severity: "major", evidence: "heuristic" },
  { id: "html-size", dim: "performance", points: 3, scope: "page", severity: "minor", evidence: "heuristic" },
  { id: "mixed-content", dim: "performance", points: 4, scope: "page", severity: "major", evidence: "verified" },
  { id: "viewport", dim: "performance", points: 4, scope: "page", severity: "major", evidence: "verified" },
  { id: "img-dimensions", dim: "performance", points: 3, scope: "page", severity: "minor", evidence: "verified" },
  { id: "script-weight", dim: "performance", points: 3, scope: "page", severity: "minor", evidence: "heuristic" },
  { id: "json-ld", dim: "structured", points: 4, scope: "page", severity: "major", evidence: "verified" },
  { id: "lang", dim: "structured", points: 2, scope: "page", severity: "minor", evidence: "verified" },
  { id: "img-alt", dim: "structured", points: 2, scope: "page", severity: "minor", evidence: "verified" },
  { id: "landmarks", dim: "structured", points: 2, scope: "page", severity: "minor", evidence: "heuristic" },
  { id: "favicon", dim: "structured", points: 2, scope: "page", severity: "minor", evidence: "verified" },
  { id: "og-basic", dim: "ai", points: 2, scope: "page", severity: "minor", evidence: "verified" },
  { id: "og-image", dim: "ai", points: 2, scope: "page", severity: "minor", evidence: "verified" },
  { id: "twitter-card", dim: "ai", points: 1, scope: "page", severity: "minor", evidence: "verified" },
  { id: "ai-search-bots", dim: "ai", points: 2, scope: "site", severity: "major", evidence: "verified" },
  { id: "jsonld-visible", dim: "ai", points: 1, scope: "page", severity: "minor", evidence: "heuristic" },
  // GEO-era schema checks (v1.14.0): scored only when applicable —
  // a page with no Product/FAQ/video markup gets "unknown" (excluded),
  // never a penalty for lacking another page type's schema.
  { id: "schema-fields", dim: "structured", points: 2, scope: "page", severity: "major", evidence: "verified" },
  { id: "review-markup", dim: "structured", points: 1, scope: "page", severity: "minor", evidence: "verified" },
  { id: "entity-signals", dim: "ai", points: 1, scope: "page", severity: "minor", evidence: "verified" },
  { id: "faq-consistency", dim: "ai", points: 1, scope: "page", severity: "major", evidence: "verified" },
  { id: "ai-training-bots", dim: "ai", points: 0, scope: "site", severity: "info", evidence: "experimental" },
  { id: "llms-txt", dim: "ai", points: 0, scope: "site", severity: "info", evidence: "experimental" },
];

const TEXT = {
  https: {
    en: ["HTTPS", "Serve the site over HTTPS with a valid certificate and redirect http to https."],
    zh: ["HTTPS 安全連線", "全站改用 HTTPS 並把 http 重新導向到 https。"],
  },
  status: {
    en: ["HTTP status", "The page should return 200. Fix server errors or broken routes."],
    zh: ["HTTP 狀態碼", "頁面應回傳 200，修復伺服器錯誤或失效路由。"],
  },
  redirects: {
    en: ["Redirect chain", "Keep redirects to at most one hop; link directly to the final URL."],
    zh: ["重導向鏈", "重導向最多一跳，連結直接指向最終網址。"],
  },
  canonical: {
    en: ["Canonical URL", 'Add <link rel="canonical"> pointing to the preferred URL of this page.'],
    zh: ["標準網址（canonical）", '加上 <link rel="canonical"> 指向此頁的首選網址。'],
  },
  "robots-meta": {
    en: ["Indexable (robots meta)", "Remove noindex if this page should appear in search results."],
    zh: ["可被索引（robots meta）", "若此頁要出現在搜尋結果，移除 noindex。"],
  },
  "robots-txt": {
    en: ["robots.txt", "Publish /robots.txt and reference your sitemap inside it."],
    zh: ["robots.txt", "在網站根目錄放 robots.txt，並在裡面指向 sitemap。"],
  },
  sitemap: {
    en: ["XML sitemap", "Publish /sitemap.xml listing your important pages and submit it in Search Console."],
    zh: ["XML Sitemap", "發布 /sitemap.xml 列出重要頁面，並提交到 Search Console。"],
  },
  title: {
    en: ["Title tag", "Write a unique title of roughly 30–60 characters (15–30 CJK characters) with the main keyword near the front. Very short or very long titles get truncated or rewritten."],
    zh: ["標題（title）", "寫一個獨一無二、約 15–30 個中文字（英文 30–60 字元）的標題，主關鍵字放前面。"],
  },
  "meta-description": {
    en: ["Meta description", "Add a meta description of roughly 70–160 characters that sells the click."],
    zh: ["搜尋摘要（meta description）", "加上約 50–80 個中文字（英文 70–160 字元）的描述，寫給想點進來的人看。"],
  },
  h1: {
    en: ["H1 heading", "Add an H1 that states what the page is about (more than one is not penalised)."],
    zh: ["大標題（H1）", "加一個 H1 講清楚這頁在講什麼（多個 H1 不扣分）。"],
  },
  "heading-order": {
    en: ["Heading hierarchy", "Nest headings in order (H2 under H1, H3 under H2) without skipping levels."],
    zh: ["標題階層", "標題依序巢狀（H1 下 H2、H2 下 H3），不要跳級。"],
  },
  "content-length": {
    en: ["Content depth", "Thin pages rarely rank. Aim for 600+ words of useful, original content on pages you want found; under ~250 reads as a shell."],
    zh: ["內容深度", "內容太薄很難排名，想被搜到的頁面建議 600 字以上有用、原創內容；低於約 250 字看起來像空殼。"],
  },
  "internal-links": {
    en: ["Internal links", "Link to related pages on your own site (10+ on a hub/home page) so crawlers and readers can go deeper."],
    zh: ["內部連結", "連到自己站內相關頁面（首頁/入口頁建議 10 個以上），讓爬蟲和讀者都能往下看。"],
  },
  "link-text": {
    en: ["Link text quality", "Give links descriptive text. Empty links and generic text like 'click here' tell search engines and screen readers nothing."],
    zh: ["連結文字品質", "連結文字要講清楚連去哪。空連結和「點這裡」這種文字，搜尋引擎和螢幕閱讀器都看不懂。"],
  },
  "img-dimensions": {
    en: ["Image dimensions (CLS)", "Put width and height on images so the browser reserves space and the page does not jump while loading (layout shift)."],
    zh: ["圖片尺寸（防版面跳動）", "圖片加上 width 和 height，瀏覽器先留好位置，載入時版面才不會跳來跳去。"],
  },
  "script-weight": {
    en: ["Script weight", "Every external script is a download + parse cost on phones. Bundle, defer, or drop scripts the page does not need."],
    zh: ["Script 重量", "每支外部 script 在手機上都要下載加解析。打包、延遲載入，或拿掉這頁用不到的 script。"],
  },
  favicon: {
    en: ["Favicon (declared + files)", "Declare rel=\"icon\" AND ship the files: /favicon.ico (16/32/48), apple-touch-icon 180×180, and a web manifest with 192×192 + 512×512 icons. An SVG-only declaration leaves Bing and older browsers showing a default or stale icon."],
    zh: ["網站小圖示 favicon（宣告＋實檔）", "除了宣告 rel=\"icon\"，實檔也要齊：/favicon.ico（16/32/48）、apple-touch-icon 180×180、manifest 含 192×192 與 512×512。只宣告 SVG，Bing 和舊瀏覽器會顯示預設或舊圖標。"],
  },
  "og-basic": {
    en: ["Open Graph title/description", "Add og:title and og:description so shared links show a proper preview."],
    zh: ["Open Graph 標題/描述", "加上 og:title 與 og:description，分享連結時才有像樣的預覽。"],
  },
  "og-image": {
    en: ["Open Graph image", "Add og:image at 1200×630 and declare og:image:width/height so LINE/Facebook/X render the large preview reliably."],
    zh: ["Open Graph 圖片", "加上 1200×630 的 og:image 並宣告 og:image:width/height，LINE/Facebook/X 才會穩定顯示大圖預覽。"],
  },
  "twitter-card": {
    en: ["Twitter/X card", 'Add <meta name="twitter:card" content="summary_large_image">.'],
    zh: ["Twitter/X 卡片", '加上 <meta name="twitter:card" content="summary_large_image">。'],
  },
  "json-ld": {
    en: ["Structured data (JSON-LD)", "Add valid JSON-LD (Organization, WebSite, Article, Product…) so search engines understand the page."],
    zh: ["結構化資料 JSON-LD", "加上有效的 JSON-LD（Organization、WebSite、Article、Product 等），讓搜尋引擎看懂這頁。"],
  },
  "load-time": {
    en: ["Load time (rough)", "Slow pages lose rankings and readers. Compress images, cache, and trim scripts."],
    zh: ["載入時間（粗測）", "慢的頁面同時掉排名和讀者：壓縮圖片、開快取、減少 script。"],
  },
  "html-size": {
    en: ["HTML size", "Keep the HTML document lean; move heavy inline data/scripts out."],
    zh: ["HTML 大小", "HTML 本體保持輕量，大型 inline 資料與 script 移出去。"],
  },
  "mixed-content": {
    en: ["No mixed content", "Load every resource over https; http resources on an https page get blocked."],
    zh: ["無混合內容", "所有資源都用 https 載入，https 頁面裡的 http 資源會被瀏覽器擋下。"],
  },
  viewport: {
    en: ["Mobile viewport", 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.'],
    zh: ["手機 viewport", '加上 <meta name="viewport" content="width=device-width, initial-scale=1">。'],
  },
  lang: {
    en: ["Language attribute", 'Set <html lang="..."> so search engines and screen readers know the language.'],
    zh: ["語言屬性", '設定 <html lang="...">，讓搜尋引擎與螢幕閱讀器知道語言。'],
  },
  "img-alt": {
    en: ["Image alt text", "Give every meaningful image a short alt text; decorative images get alt=\"\"."],
    zh: ["圖片 alt 文字", "每張有意義的圖片給簡短 alt，裝飾圖用 alt=\"\"。"],
  },
  landmarks: {
    en: ["Semantic landmarks", "Use header/nav/main/footer elements so the page structure is machine-readable."],
    zh: ["語意地標", "用 header/nav/main/footer 元素，讓頁面結構能被機器讀懂。"],
  },
  "ai-search-bots": {
    en: ["AI search crawlers allowed", "OAI-SearchBot, Claude-SearchBot, PerplexityBot and Applebot feed AI search answers. A named robots.txt group overrides the * group — if you name them, repeat your Allow rules there."],
    zh: ["AI 搜尋爬蟲未被誤擋", "OAI-SearchBot、Claude-SearchBot、PerplexityBot、Applebot 負責 AI 搜尋答案。robots.txt 具名群組會覆蓋 * 群組——有具名就要在該群組重寫 Allow 規則。"],
  },
  "jsonld-visible": {
    en: ["Structured data matches visible text", "Names/headlines in JSON-LD should also appear in the visible page text; mismatched structured data can be ignored or treated as spammy."],
    zh: ["結構化資料與可見文字一致", "JSON-LD 裡的名稱/標題也應出現在頁面可見文字中；不一致的結構化資料可能被忽略或視為作弊。"],
  },
  "ai-training-bots": {
    en: ["AI training crawlers (info only)", "GPTBot, ClaudeBot, Google-Extended, Applebot-Extended and CCBot are training/dataset controls, separate from AI search. Blocking Google-Extended does not affect Google Search ranking or AI Overviews; it affects training and Gemini product grounding. Policy choice, no score change."],
    zh: ["AI 訓練爬蟲（僅資訊）", "GPTBot、ClaudeBot、Google-Extended、Applebot-Extended、CCBot 是訓練/資料集控制，與 AI 搜尋分開。擋 Google-Extended 不影響 Google 搜尋排名與 AI Overviews，影響的是訓練與 Gemini 產品引用。擋不擋是政策選擇，不影響分數。"],
  },
  "llms-txt": {
    en: ["llms.txt (info only, optional)", "Google states Search does not use llms.txt. Other AI tools may read it, so it is optional — missing it costs nothing; if present, keep its links alive."],
    zh: ["llms.txt（僅資訊，選配）", "Google 官方表示搜尋不使用 llms.txt，其他 AI 工具可能讀，屬選配。沒有不扣分；有放就保持連結有效。"],
  },
  "schema-fields": {
    en: ["Schema field completeness (Product/Review/Video)", "Fill the core fields: Product needs name + offers.price/priceCurrency/availability; Review needs author + reviewRating.ratingValue; VideoObject needs name/thumbnailUrl/uploadDate. Only checked when that schema (or a video embed) is on the page."],
    zh: ["結構化資料欄位完整度（商品／評價／影片）", "核心欄位要齊：Product 要 name＋offers 的 price/priceCurrency/availability；Review 要 author＋reviewRating.ratingValue；VideoObject 要 name/thumbnailUrl/uploadDate。頁面有這類標記（或影片嵌入）才檢查。"],
  },
  "review-markup": {
    en: ["Review / star-rating markup", "Commerce and local pages with real, visible reviews can mark them up (Review or AggregateRating) to qualify for star rich results. Red line: self-serving reviews (a business rating itself) do not show stars, and fake reviews can trigger a manual action. Only mark up real reviews."],
    zh: ["評價／星等標記", "電商與在地頁面若有真實、頁面可見的評價，加上 Review 或 AggregateRating 標記，才有資格顯示星等複合式結果。紅線：自家評價標自己不顯示星等，假評價可能被人工處置。只標真實評價。"],
  },
  "entity-signals": {
    en: ["Entity signals (who is behind this site)", "Add Organization/Person JSON-LD with name and sameAs links to your official profiles; articles should name an author. This helps readers and Google confirm who you are — it is not a ranking guarantee."],
    zh: ["實體訊號（這站是誰做的）", "加上 Organization/Person JSON-LD，寫明名稱並用 sameAs 連到官方社群／簡介頁；文章要署名作者。幫讀者與 Google 確認你是誰，不保證排名。"],
  },
  "faq-consistency": {
    en: ["FAQ markup matches visible text", "Every question and answer in FAQPage JSON-LD must also be visible on the page — Google's rules require it. Note: FAQ rich results have been restricted since 2023 (authoritative government/health sites); the markup only helps machines understand the page."],
    zh: ["FAQ 標記與頁面內容一致", "FAQPage JSON-LD 裡的每個問答都必須真的出現在頁面可見文字——這是 Google 明文規定。提醒：FAQ 豐富結果 2023 年起已限縮（只給權威政府／健康網站），標記只是幫機器理解頁面。"],
  },
};

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function attr(tag, name) {
  const m = tag.match(new RegExp(name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

function metaContent(html, key, kind = "name") {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const t of tags) {
    const v = attr(t, kind);
    if (v && v.toLowerCase() === key.toLowerCase()) return attr(t, "content") ?? "";
  }
  return null;
}

// --- robots.txt parsing (RFC 9309 group semantics, simplified) ---
export function parseRobots(text) {
  const groups = [];
  let current = null;
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!current || current.rules.length) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(val.toLowerCase());
    } else if (current && (key === "allow" || key === "disallow")) {
      current.rules.push({ type: key, path: val });
    }
  }
  return groups;
}

// Is `path` blocked for `agent`? A group naming the agent replaces the *
// group entirely. Longest matching rule wins; Allow wins ties.
export function robotsBlocked(groups, agent, path = "/") {
  const named = groups.filter((g) => g.agents.includes(agent.toLowerCase()));
  const applicable = named.length ? named : groups.filter((g) => g.agents.includes("*"));
  let best = null;
  for (const g of applicable) for (const r of g.rules) {
    if (!r.path) continue;
    // Wildcards anywhere in the pattern (/*.pdf$), not just a trailing
    // *: escape everything else, * becomes .*, a trailing $ anchors.
    const anchored = r.path.endsWith("$");
    const body = anchored ? r.path.slice(0, -1) : r.path;
    const re = new RegExp("^" + body.split("*")
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")
      + (anchored ? "$" : ""));
    if (re.test(path) || r.path === "/") {
      if (!best || r.path.length > best.path.length ||
          (r.path.length === best.path.length && r.type === "allow")) best = r;
    }
  }
  return best?.type === "disallow";
}

export const AI_SEARCH_BOTS = ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "Applebot"];
export const AI_TRAINING_BOTS = ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot"];

export function detectStack(html) {
  const gen = (html.match(/<meta[^>]*name=["']generator["'][^>]*content=["']([^"']+)/i) || [])[1] || "";
  if (/wp-content|wp-includes/i.test(html) || /wordpress/i.test(gen)) return "WordPress";
  if (/cdn\.shopify\.com|Shopify\.theme/i.test(html)) return "Shopify";
  if (/__NEXT_DATA__|\/_next\//.test(html)) return "Next.js";
  if (/__NUXT__|\/_nuxt\//.test(html)) return "Nuxt";
  if (/astro-island|data-astro-/i.test(html) || /astro/i.test(gen)) return "Astro";
  if (/hugo/i.test(gen)) return "Hugo";
  if (/jekyll/i.test(gen)) return "Jekyll";
  if (/sveltekit|__sveltekit/i.test(html)) return "SvelteKit";
  return gen ? gen.split(" ")[0] : "unknown/static";
}

export function analyze(html, ctx = {}) {
  const finalUrl = ctx.finalUrl || ctx.url || "";
  const detected = detectIntent(html, { headers: ctx.headers || {}, sitemap: ctx.sitemap ?? null });
  const intentMode = ctx.intent === "private" || ctx.intent === "public"
    ? ctx.intent : detected.suggested;
  const intentSource = ctx.intent === "private" || ctx.intent === "public" ? "user" : "auto";
  const privateMode = intentMode === "private";
  const designDirection = detectDesignDirection(html, ctx.cssTexts || []);
  // Forcing public mode turns design adjustments off (user override).
  const designAdjust = ctx.intent !== "public" && designDirection.confidence === "strong";
  const designSkipped = designAdjust
    && designDirection.adjustments.some((a) => a.id === "short-page")
    ? new Set(["content-length", "internal-links"]) : new Set();
  let host = "";
  try { host = new URL(finalUrl).hostname; } catch { /* keep empty */ }
  const results = {};
  const set = (id, status, evidence) => { results[id] = { status, evidence }; };

  // technical
  if (finalUrl.startsWith("https://")) set("https", "pass", "https");
  else if (finalUrl.startsWith("http://")) set("https", "fail", "http only");
  else set("https", "unknown", "no URL");

  if (typeof ctx.status === "number") {
    if (ctx.status === 200) set("status", "pass", "200");
    else if (ctx.status >= 300 && ctx.status < 400) set("status", "warn", String(ctx.status));
    else set("status", "fail", String(ctx.status));
  } else set("status", "unknown", "not fetched directly");

  if (typeof ctx.redirectCount === "number") {
    if (ctx.redirectCount <= 1) set("redirects", "pass", `${ctx.redirectCount} redirect(s)`);
    else if (ctx.redirectCount === 2) set("redirects", "warn", "2 redirects");
    else set("redirects", "fail", `${ctx.redirectCount} redirects`);
  } else set("redirects", "unknown", "not measured");

  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  const canonical = linkTags.find((t) => /rel\s*=\s*["']?canonical/i.test(t));
  if (canonical) {
    const href = attr(canonical, "href") || "";
    let target = null;
    if (href) { try { target = new URL(href, finalUrl || undefined); } catch { target = null; } }
    const norm = (u) => u.origin + (u.pathname.replace(/\/+$/, "") || "/");
    if (target && ["http:", "https:"].includes(target.protocol)) {
      let selfRef = false;
      try { selfRef = norm(target) === norm(new URL(finalUrl)); } catch { selfRef = false; }
      // Strict (2026-12-17): canonical pointing at another URL tells
      // Google "index that one, not this page" — fine for duplicates,
      // but a page claiming to be a copy of another is not a clean pass.
      if (selfRef) set("canonical", "pass", href);
      else set("canonical", "warn", `points to a different URL: ${href.slice(0, 80)} (this page asks Google to index that one instead)`);
    } else set("canonical", "warn", href ? `unparseable href: ${href.slice(0, 70)}` : "present but href empty");
  } else set("canonical", "fail", "missing");

  const robotsMeta = (metaContent(html, "robots") || "").toLowerCase();
  if (robotsMeta.includes("noindex")) set("robots-meta", "fail", robotsMeta);
  else set("robots-meta", "pass", robotsMeta || "indexable (default)");

  if (ctx.robotsTxt == null) set("robots-txt", "unknown", "not checked");
  else if (ctx.robotsTxt.found) set("robots-txt", ctx.robotsTxt.hasSitemapRef ? "pass" : "warn", ctx.robotsTxt.hasSitemapRef ? "found, references sitemap" : "found, but no Sitemap: line inside");
  else set("robots-txt", "fail", "not found");

  if (ctx.sitemap == null) set("sitemap", "unknown", "not checked");
  else if (ctx.sitemap.found) set("sitemap", "pass", ctx.sitemap.url || "found");
  else set("sitemap", "fail", "not found");

  // onpage
  const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleM ? stripTags(titleM[1]) : "";
  // CJK glyphs render ~2x wider than Latin; weight them so zh/ja/ko titles
  // are not judged by Latin character counts.
  const effLen = (t) => t.length + (t.match(/[一-鿿぀-ヿ가-힯]/g) || []).length;
  // Strict (2026-12-17): pass band = roughly 30-60 Latin chars /
  // 15-30 CJK chars (effLen counts CJK double). Shorter wastes the
  // snippet; longer gets truncated or rewritten by Google.
  if (!title) set("title", "fail", "missing");
  else if (effLen(title) < 24) set("title", "warn", `${title.length} chars (short): ${title}`);
  else if (effLen(title) > 64) set("title", "warn", `${title.length} chars (long, likely truncated): ${title.slice(0, 80)}…`);
  else set("title", "pass", `${title.length} chars: ${title}`);

  const desc = metaContent(html, "description");
  if (!desc) set("meta-description", "fail", "missing");
  else if (effLen(desc) < 90) set("meta-description", "warn", `${desc.length} chars (short: aim ~70-160 Latin / 50-80 CJK chars)`);
  else if (effLen(desc) > 170) set("meta-description", "warn", `${desc.length} chars (long, likely truncated)`);
  else set("meta-description", "pass", `${desc.length} chars`);

  const h1s = html.match(/<h1\b[^>]*>/gi) || [];
  if (h1s.length >= 1) set("h1", "pass", `${h1s.length} H1`);
  else set("h1", "fail", "no H1");

  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>/gi)].map((m) => Number(m[1]));
  let skip = false;
  for (let i = 1; i < headings.length; i++) if (headings[i] > headings[i - 1] + 1) skip = true;
  const h2Count = headings.filter((h) => h === 2).length;
  if (headings.length === 0) set("heading-order", "fail", "no headings");
  else if (skip) set("heading-order", "warn", `levels: ${headings.slice(0, 12).join(">")}`);
  else if (h2Count < 2) set("heading-order", "warn", `${headings.length} heading(s), only ${h2Count} H2 — page has no real section structure`);
  else set("heading-order", "pass", `${headings.length} headings (${h2Count} H2), no skipped levels`);

  const text = stripTags(html);
  const cjk = (text.match(/[一-鿿぀-ヿ가-힯]/g) || []).length;
  const words = text.split(/\s+/).filter(Boolean).length + Math.floor(cjk / 2);
  if (words >= 600) set("content-length", "pass", `~${words} words of static text`);
  else if (words >= 250) set("content-length", "warn", `~${words} words of static text (thin: 600+ for pages you want found)`);
  else set("content-length", "fail", `~${words} words of static text (near-empty shell?)`);

  // href may be unquoted (href=/articles/) and relative without a leading
  // slash (href="WhatIs.html") — both are valid HTML and common on
  // hand-written or minified pages; resolve against the page URL.
  const anchors = [...html.matchAll(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)]
    .map((m) => m[1] ?? m[2] ?? m[3] ?? "");
  const internal = anchors.filter((h) => {
    if (!h || h.startsWith("#") || /^(mailto|tel|javascript|data):/i.test(h)) return false;
    try { return new URL(h, finalUrl || undefined).hostname === host && host !== ""; }
    catch { return h.startsWith("/") || h.startsWith("./") || h.startsWith("../"); }
  }).length;
  if (internal >= 10) set("internal-links", "pass", `${internal} internal links`);
  else if (internal >= 3) set("internal-links", "warn", `${internal} internal links (hub pages should link out 10+)`);
  else set("internal-links", "fail", `${internal} internal link(s)`);

  // Link text quality: empty anchors (icon-only without aria-label) and
  // generic "click here / 更多" text carry no ranking or a11y signal.
  const anchorEls = [...html.matchAll(/<a\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/a>/gi)]
    .filter((m) => /href\s*=/.test(m[1]));
  if (anchorEls.length === 0) set("link-text", "unknown", "no links");
  else {
    const generic = /^(click here|here|more|read more|link|點這裡|按這裡|這裡|更多|了解更多|詳情|前往|go|»|>|→)$/i;
    const bad = anchorEls.filter((m) => {
      const label = (attr("<a" + m[1] + ">", "aria-label") || "").trim();
      const t = stripTags(m[2]).trim();
      const hasImgAlt = /<img\b[^>]*alt\s*=\s*["'][^"']+["']/i.test(m[2]);
      return !label && !hasImgAlt && (!t || generic.test(t));
    }).length;
    const ratio = bad / anchorEls.length;
    const ev = `${bad}/${anchorEls.length} links have empty or generic text`;
    if (ratio <= 0.1) set("link-text", "pass", ev);
    else if (ratio <= 0.25) set("link-text", "warn", ev);
    else set("link-text", "fail", ev);
  }

  // social
  const ogTitle = metaContent(html, "og:title", "property");
  const ogDesc = metaContent(html, "og:description", "property");
  if (ogTitle && ogDesc) set("og-basic", "pass", "og:title + og:description");
  else if (ogTitle || ogDesc) set("og-basic", "warn", ogTitle ? "og:description missing" : "og:title missing");
  else set("og-basic", "fail", "missing");

  const ogImage = metaContent(html, "og:image", "property");
  const ogW = Number(metaContent(html, "og:image:width", "property")) || 0;
  const ogH = Number(metaContent(html, "og:image:height", "property")) || 0;
  if (ogImage && ogW >= 1000 && ogH >= 500) set("og-image", "pass", `${ogW}×${ogH} declared: ${ogImage.slice(0, 70)}`);
  else if (ogImage) set("og-image", "warn", `present but og:image:width/height not declared (or under 1000×500) — previews may render small or late`);
  else set("og-image", "fail", "missing");

  const twitter = metaContent(html, "twitter:card");
  if (twitter) set("twitter-card", "pass", twitter);
  else set("twitter-card", "fail", "missing (X falls back to Open Graph, often as a small card)");

  const ldBlocks = [...html.matchAll(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  if (ldBlocks.length === 0) set("json-ld", "fail", "no JSON-LD");
  else {
    let valid = 0; const types = [];
    for (const b of ldBlocks) {
      try {
        const data = JSON.parse(b[1].trim());
        valid++;
        const items = Array.isArray(data) ? data : (data["@graph"] || [data]);
        for (const it of items) if (it && it["@type"]) types.push(String(it["@type"]));
      } catch { /* invalid block */ }
    }
    const uniqTypes = [...new Set(types)];
    if (valid === ldBlocks.length && uniqTypes.length >= 2)
      set("json-ld", "pass", `${valid} block(s), ${uniqTypes.length} types: ${uniqTypes.join(", ")}`);
    else if (valid === ldBlocks.length)
      set("json-ld", "warn", `${valid} block(s), only ${uniqTypes.length} type (${uniqTypes.join(", ") || "untyped"}) — add WebSite/Organization/BreadcrumbList or page-type schema`);
    else if (valid > 0) set("json-ld", "warn", `${valid}/${ldBlocks.length} blocks parse`);
    else set("json-ld", "fail", "JSON-LD present but invalid JSON");
  }

  // performance
  if (typeof ctx.loadMs === "number") {
    // Points cut 7->4 in the same calibration: single-sample fetch
    // time swung one site 1962-6298ms across runs, so it must not
    // dominate the dimension. Thresholds calibrated 2026-12-15: one cold fetch (DNS+TLS+TTFB)
    // took 1.2-1.8s even for the 577-byte example.com, so the old
    // 1500ms pass line failed 11 of 12 real sites on network noise.
    if (ctx.loadMs <= 2000) set("load-time", "pass", `${ctx.loadMs} ms (HTML fetch)`);
    else if (ctx.loadMs <= 4000) set("load-time", "warn", `${ctx.loadMs} ms (HTML fetch)`);
    else set("load-time", "fail", `${ctx.loadMs} ms (HTML fetch)`);
  } else set("load-time", "unknown", "not measured");

  const bytes = typeof ctx.htmlBytes === "number" ? ctx.htmlBytes : new TextEncoder().encode(html).length;
  const kb = Math.round(bytes / 1024);
  if (kb <= 100) set("html-size", "pass", `${kb} KB HTML`);
  else if (kb <= 300) set("html-size", "warn", `${kb} KB HTML (lean pages stay under ~100 KB)`);
  else set("html-size", "fail", `${kb} KB HTML`);

  const mixed = [...html.matchAll(/<(?:img|script|link|iframe|source|video|audio)\b[^>]*(?:src|href)\s*=\s*(?:["'](http:\/\/[^"']+)["']|(http:\/\/[^\s>]+))/gi)];
  if (!finalUrl.startsWith("https://")) set("mixed-content", "unknown", "page itself is http");
  else if (mixed.length === 0) set("mixed-content", "pass", "no http resources");
  else set("mixed-content", "fail", `${mixed.length} http resource(s), e.g. ${(mixed[0][1] ?? mixed[0][2]).slice(0, 70)}`);

  // accessibility
  const viewport = metaContent(html, "viewport");
  if (viewport && /width\s*=\s*device-width/i.test(viewport) && /initial-scale/i.test(viewport)) set("viewport", "pass", viewport);
  else if (viewport) set("viewport", "warn", `${viewport} (want width=device-width, initial-scale=1)`);
  else set("viewport", "fail", "missing");

  const htmlTag = (html.match(/<html\b[^>]*>/i) || [""])[0];
  const lang = attr(htmlTag, "lang");
  if (lang) set("lang", "pass", lang);
  else set("lang", "fail", "missing");

  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  if (imgs.length === 0) set("img-alt", "unknown", "no images to check");
  else {
    const withAlt = imgs.filter((t) => attr(t, "alt") !== null).length;
    const emptyAlt = imgs.filter((t) => (attr(t, "alt") ?? "x").trim() === "").length;
    const pct = Math.round((withAlt / imgs.length) * 100);
    const emptyRatio = emptyAlt / imgs.length;
    if (pct >= 95 && emptyRatio <= 0.3) set("img-alt", "pass", `${withAlt}/${imgs.length} images have alt (${emptyAlt} decorative-empty)`);
    else if (pct >= 80) set("img-alt", "warn", `${withAlt}/${imgs.length} images have alt (${pct}%, ${emptyAlt} empty)`);
    else set("img-alt", "fail", `${withAlt}/${imgs.length} images have alt (${pct}%)`);
  }

  // Image dimensions: width+height reserves space, prevents CLS.
  if (imgs.length === 0) set("img-dimensions", "unknown", "no images to check");
  else {
    const withDim = imgs.filter((t) => attr(t, "width") !== null && attr(t, "height") !== null).length;
    const pct = Math.round((withDim / imgs.length) * 100);
    if (pct >= 90) set("img-dimensions", "pass", `${withDim}/${imgs.length} images declare width+height`);
    else if (pct >= 50) set("img-dimensions", "warn", `${withDim}/${imgs.length} images declare width+height (${pct}%) — the rest can shift layout while loading`);
    else set("img-dimensions", "fail", `${withDim}/${imgs.length} images declare width+height (${pct}%)`);
  }

  // Script weight: external script count + inline script bytes.
  const extScripts = (html.match(/<script\b[^>]*\bsrc\s*=/gi) || []).length;
  const inlineBytes = [...html.matchAll(/<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script>/gi)]
    .filter((m) => !/\bsrc\s*=/i.test(m[1]) && !/application\/ld\+json/i.test(m[1]))
    .reduce((sum, m) => sum + m[2].length, 0);
  const inlineKb = Math.round(inlineBytes / 1024);
  if (extScripts <= 10 && inlineKb <= 50) set("script-weight", "pass", `${extScripts} external script(s), ${inlineKb} KB inline JS`);
  else if (extScripts <= 25 && inlineKb <= 150) set("script-weight", "warn", `${extScripts} external script(s), ${inlineKb} KB inline JS — phones pay for every one`);
  else set("script-weight", "fail", `${extScripts} external script(s), ${inlineKb} KB inline JS`);

  const bodyHtml = html.split(/<body\b[^>]*>/i)[1] ?? html.replace(/<head[\s\S]*?<\/head>/i, " ");
  const landmarks = ["header", "nav", "main", "footer"].filter((t) => new RegExp(`<${t}\\b`, "i").test(bodyHtml));
  if (landmarks.length === 4) set("landmarks", "pass", landmarks.join(", "));
  else if (landmarks.length >= 2) set("landmarks", "warn", `${landmarks.join(", ")} (missing: ${["header","nav","main","footer"].filter((t) => !landmarks.includes(t)).join(", ")})`);
  else set("landmarks", "fail", landmarks.length ? landmarks.join(", ") : "no semantic landmarks");

  // Favicon: declaration alone is not enough (v1.19.1). Bing and older
  // browsers read /favicon.ico directly; iOS reads apple-touch-icon;
  // Android/install prompts read manifest icons. ctx.faviconFiles is
  // probed by the fetcher (content-type + magic bytes — SPA fallbacks
  // answer 200 + index.html for missing files, which is NOT an icon).
  // Per-part null = unverifiable (WAF/timeout): never penalised, the
  // same unknown principle as every other check. No probe at all
  // (proxy path, autofix) keeps the old declared-or-not grading.
  {
    const iconLink = linkTags.find((tag) => {
      const rel = (attr(tag, "rel") || "").toLowerCase();
      if (!rel.split(/\s+/).includes("icon")) return false;
      // <link rel=icon href=data:,> is the "no favicon, stop asking"
      // idiom (example.com) — an empty data URI is not an icon.
      const href = (attr(tag, "href") || "").trim();
      return href !== "" && !/^data:[;,]?$/i.test(href);
    });
    const appleDeclared = linkTags.some((tag) =>
      (attr(tag, "rel") || "").toLowerCase().split(/\s+/).includes("apple-touch-icon"));
    const ff = ctx.faviconFiles ?? null;
    if (!ff) {
      if (iconLink) set("favicon", "pass", `${(attr(iconLink, "href") || "declared").slice(0, 60)} (declared; icon files not probed on this path)`);
      else set("favicon", "fail", "no rel=icon declared");
    } else {
      const missing = [];
      if (!iconLink) missing.push("no rel=icon declared");
      if (ff.ico === false) missing.push("/favicon.ico missing (Bing/older browsers show a default or stale icon)");
      const appleOk = appleDeclared || ff.appleTouch === true;
      if (!appleOk && ff.appleTouch === false) missing.push("apple-touch-icon missing (iOS home-screen icon)");
      let manifestOk = false;
      if (ff.manifest) {
        const sizes = ff.manifest.sizes || [];
        manifestOk = ff.manifest.found && sizes.some((s) => s >= 192) && sizes.some((s) => s >= 512);
        if (!manifestOk) missing.push(ff.manifest.found
          ? `manifest icons incomplete (sizes: ${sizes.join(", ") || "none"}; want 192 + 512)`
          : "no web manifest with 192 + 512 icons");
      }
      const unverifiable = [ff.ico, ff.appleTouch].filter((v) => v === null).length
        + (ff.manifest === null ? 1 : 0);
      const present = [
        iconLink && "rel=icon declared",
        ff.ico === true && "/favicon.ico present",
        appleOk && "apple-touch-icon present",
        manifestOk && "manifest 192+512 icons",
      ].filter(Boolean).join(", ");
      if (!iconLink && ff.ico !== true) {
        set("favicon", "fail", missing.join("; ") || "no favicon");
      } else if (missing.length === 0) {
        set("favicon", "pass", present + (unverifiable ? ` (${unverifiable} part(s) unverifiable, not penalised)` : ""));
      } else {
        set("favicon", "warn", `${present || "partial"}; missing: ${missing.join("; ")}`);
      }
    }
  }

  // AI search / training crawler policy (robots.txt)
  const robotsGroups = ctx.robotsTxt ? parseRobots(ctx.robotsTxt.text || "") : null;
  let pagePath = "/";
  try { pagePath = new URL(finalUrl).pathname || "/"; } catch { /* keep / */ }
  if (!robotsGroups) {
    set("ai-search-bots", "unknown", "robots.txt not fetched");
    set("ai-training-bots", "unknown", "robots.txt not fetched");
  } else {
    const blockedSearch = AI_SEARCH_BOTS.filter((b) => robotsBlocked(robotsGroups, b, pagePath));
    if (blockedSearch.length === 0) set("ai-search-bots", "pass", "none blocked");
    else if (blockedSearch.length < AI_SEARCH_BOTS.length) set("ai-search-bots", "warn", `blocked: ${blockedSearch.join(", ")}`);
    else set("ai-search-bots", "fail", `all blocked: ${blockedSearch.join(", ")}`);
    const blockedTraining = AI_TRAINING_BOTS.filter((b) => robotsBlocked(robotsGroups, b, pagePath));
    set("ai-training-bots", "info",
      blockedTraining.length ? `blocked: ${blockedTraining.join(", ")}` : "none blocked (training allowed)");
  }

  // llms.txt — experimental, info only, never scored
  if (ctx.llmsTxt == null) set("llms-txt", "unknown", "not checked");
  else if (ctx.llmsTxt.found) set("llms-txt", "info", `present, ${ctx.llmsTxt.linkCount ?? 0} link(s)`);
  else set("llms-txt", "info", "absent (no penalty)");

  // JSON-LD vs visible text consistency
  {
    const names = [];
    for (const b of ldBlocks) {
      try {
        const data = JSON.parse(b[1].trim());
        const items = Array.isArray(data) ? data : (data["@graph"] || [data]);
        for (const it of items) {
          if (it?.name) names.push(String(it.name));
          if (it?.headline) names.push(String(it.headline));
        }
      } catch { /* counted in json-ld check */ }
    }
    if (names.length === 0) set("jsonld-visible", "unknown", "no name/headline in JSON-LD");
    else {
      const visible = text.toLowerCase();
      const missing = names.filter((n) => {
        const full = n.toLowerCase();
        if (visible.includes(full.slice(0, 40))) return false;
        // "TaiCalc 生活計算工具" vs visible "TaiCalc｜台灣生活計算工具":
        // every significant token present counts as a match.
        const tokens = full.split(/[\s|｜\-–—:：·・,，、/]+/).filter((x) => x.length >= 2);
        if (tokens.length > 0 && tokens.every((x) => visible.includes(x))) return false;
        // CJK names have no spaces to tokenise ("生活計算工具" vs
        // visible "生活 計算 工具"): compare with separators removed,
        // and accept when every bigram of a long CJK run is visible.
        const compact = (s) => s.replace(/[\s|｜\-–—:：·・,，、/]+/g, "");
        const visibleCompact = compact(visible);
        if (compact(full).length >= 2 && visibleCompact.includes(compact(full).slice(0, 40))) return false;
        const cjkRuns = full.match(/[\u3400-\u9fff]{4,}/g) || [];
        return !(cjkRuns.length > 0 && cjkRuns.every((run) =>
          [...run].slice(0, -1).every((ch, i) => visibleCompact.includes(ch + run[i + 1]))));
      });
      if (missing.length === 0) set("jsonld-visible", "pass", `${names.length} name(s) match visible text`);
      else set("jsonld-visible", "warn", `not in visible text: ${missing[0].slice(0, 60)}`);
    }
  }


  // --- GEO-era schema checks (v1.14.0) ---
  // Collect every JSON-LD object with an @type, nested included
  // (offers, aggregateRating, mainEntity questions, author…).
  const ldItems = [];
  const collectLd = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach(collectLd); return; }
    if (node["@type"]) ldItems.push(node);
    for (const v of Object.values(node)) collectLd(v);
  };
  for (const b of ldBlocks) {
    try { collectLd(JSON.parse(b[1].trim())); } catch { /* counted in json-ld */ }
  }
  const typesOf = (it) => (Array.isArray(it["@type"]) ? it["@type"] : [it["@type"]]).map(String);
  const byType = (...names) => ldItems.filter((it) => typesOf(it).some((t) => names.includes(t)));
  const hasField = (obj, key) => obj != null && obj[key] !== undefined && obj[key] !== null && obj[key] !== "";

  // schema-fields: Product / Review / AggregateRating / VideoObject
  // core-field completeness. Unknown when none apply.
  {
    const products = byType("Product");
    const reviews = byType("Review");
    const ratings = byType("AggregateRating");
    const videos = byType("VideoObject");
    const videoEmbed = /<video\b/i.test(html)
      || /<iframe\b[^>]*src\s*=\s*["'][^"']*(youtube\.com\/embed|youtube-nocookie\.com\/embed|player\.vimeo\.com)/i.test(html);
    if (!products.length && !reviews.length && !ratings.length && !videos.length && !videoEmbed) {
      set("schema-fields", "unknown", "no Product/Review/VideoObject schema on this page");
    } else {
      const notes = [];
      let worst = "pass";
      const downgrade = (st) => {
        if (st === "fail") worst = "fail";
        else if (st === "warn" && worst === "pass") worst = "warn";
      };
      for (const prod of products) {
        const offers = Array.isArray(prod.offers) ? prod.offers[0] : prod.offers;
        const present = [], missing = [];
        (hasField(prod, "name") ? present : missing).push("name");
        (offers ? present : missing).push("offers");
        (hasField(offers, "price") || hasField(offers?.priceSpecification, "price") ? present : missing).push("offers.price");
        (hasField(offers, "priceCurrency") || hasField(offers?.priceSpecification, "priceCurrency") ? present : missing).push("offers.priceCurrency");
        (hasField(offers, "availability") ? present : missing).push("offers.availability");
        const ratingNote = hasField(prod, "aggregateRating") ? "aggregateRating present" : "no aggregateRating (optional, only with real reviews)";
        notes.push(`Product fields present: ${present.join(", ") || "none"}; missing: ${missing.join(", ") || "none"}; ${ratingNote}`);
        if (!offers || missing.includes("offers.price") || missing.includes("name")) downgrade("fail");
        else if (missing.length) downgrade("warn");
      }
      for (const rev of reviews) {
        const authorOk = hasField(rev, "author");
        const ratingOk = hasField(rev.reviewRating, "ratingValue") || hasField(rev, "ratingValue");
        notes.push(`Review fields present: ${[authorOk && "author", ratingOk && "reviewRating.ratingValue"].filter(Boolean).join(", ") || "none"}; missing: ${[!authorOk && "author", !ratingOk && "reviewRating.ratingValue"].filter(Boolean).join(", ") || "none"}`);
        if (!authorOk && !ratingOk) downgrade("fail");
        else if (!authorOk || !ratingOk) downgrade("warn");
      }
      for (const agg of ratings) {
        const valueOk = hasField(agg, "ratingValue");
        const countOk = hasField(agg, "reviewCount") || hasField(agg, "ratingCount");
        notes.push(`AggregateRating fields present: ${[valueOk && "ratingValue", countOk && "reviewCount/ratingCount"].filter(Boolean).join(", ") || "none"}; missing: ${[!valueOk && "ratingValue", !countOk && "reviewCount/ratingCount"].filter(Boolean).join(", ") || "none"}`);
        if (!valueOk && !countOk) downgrade("fail");
        else if (!valueOk || !countOk) downgrade("warn");
      }
      if (videoEmbed && !videos.length) {
        notes.push("video embed found but no VideoObject schema");
        downgrade("warn");
      }
      for (const vid of videos) {
        const present = [], missing = [];
        for (const f of ["name", "thumbnailUrl", "uploadDate"]) {
          (hasField(vid, f) ? present : missing).push(f);
        }
        notes.push(`VideoObject fields present: ${present.join(", ") || "none"}; missing: ${missing.join(", ") || "none"}`);
        if (missing.includes("name") && missing.includes("thumbnailUrl")) downgrade("fail");
        else if (missing.length) downgrade("warn");
      }
      set("schema-fields", worst, notes.join(" | ").slice(0, 300));
    }
  }

  // review-markup: only for commerce/local pages (Product or
  // LocalBusiness-type schema present); others are not punished.
  {
    const localTypes = ldItems.filter((it) => typesOf(it).some((t) =>
      t === "LocalBusiness" || /Store$|Restaurant|CafeOrCoffeeShop|HealthAndBeautyBusiness|AutomotiveBusiness|ProfessionalService/.test(t)));
    const applicable = byType("Product").length > 0 || localTypes.length > 0;
    const hasReview = byType("Review", "AggregateRating").length > 0
      || ldItems.some((it) => hasField(it, "aggregateRating") || hasField(it, "review"));
    if (!applicable) set("review-markup", "unknown", "not a commerce/local page (no Product/LocalBusiness schema)");
    else if (hasReview) set("review-markup", "pass", "Review/AggregateRating markup present");
    else set("review-markup", "warn", "commerce/local page with no Review/AggregateRating markup — add it only if you have real reviews");
  }

  // entity-signals: Organization/Person + sameAs, article author.
  {
    if (!ldItems.length) {
      set("entity-signals", "unknown", "no JSON-LD to judge entity signals");
    } else {
      const entities = byType("Organization", "Person", "LocalBusiness", "Corporation", "NGO");
      const articles = byType("Article", "BlogPosting", "NewsArticle", "TechArticle");
      const articleAuthor = articles.some((a) => hasField(a, "author"));
      const named = entities.filter((e) => hasField(e, "name"));
      const withSameAs = named.filter((e) =>
        Array.isArray(e.sameAs) ? e.sameAs.length > 0 : hasField(e, "sameAs"));
      if (entities.length && !named.length) {
        set("entity-signals", "fail", `${typesOf(entities[0])[0]} schema present but no name field`);
      } else if (withSameAs.length) {
        set("entity-signals", "pass",
          `${typesOf(withSameAs[0])[0]} "${String(withSameAs[0].name).slice(0, 40)}" with sameAs${articleAuthor ? " + article author" : ""}`);
      } else if (named.length || articleAuthor) {
        set("entity-signals", "warn",
          named.length
            ? `${typesOf(named[0])[0]} "${String(named[0].name).slice(0, 40)}" present but no sameAs links to official profiles`
            : "article author present but no Organization/Person entity with sameAs");
      } else {
        set("entity-signals", "warn", "JSON-LD present but no Organization/Person entity or article author");
      }
    }
  }

  // faq-consistency: FAQPage Q&A must be visible on the page.
  {
    const faqPages = byType("FAQPage");
    const questions = [];
    for (const faq of faqPages) {
      const main = Array.isArray(faq.mainEntity) ? faq.mainEntity : [faq.mainEntity];
      for (const q of main) {
        if (q && typeof q === "object" && (q.name || q.acceptedAnswer)) {
          questions.push({
            q: String(q.name || ""),
            a: String(q.acceptedAnswer?.text || q.acceptedAnswer || ""),
          });
        }
      }
    }
    if (!faqPages.length || !questions.length) {
      set("faq-consistency", "unknown", "no FAQPage markup on this page");
    } else {
      const normText = (t) => String(t).toLowerCase()
        .replace(/<[^>]+>/g, " ").replace(/[^\p{L}\p{N}]+/gu, "");
      const visibleNorm = normText(text);
      const visibleIn = (snippet) => {
        const n = normText(snippet);
        if (n.length < 4) return true;
        return visibleNorm.includes(n.slice(0, 60));
      };
      const missingQ = questions.filter((x) => x.q && !visibleIn(x.q));
      const missingA = questions.filter((x) => x.a && !visibleIn(x.a));
      if (missingQ.length) {
        set("faq-consistency", "fail",
          `${missingQ.length}/${questions.length} FAQ question(s) not in visible text, e.g. "${missingQ[0].q.slice(0, 60)}" — FAQ markup must match visible content`);
      } else if (missingA.length) {
        set("faq-consistency", "warn",
          `questions visible, but ${missingA.length}/${questions.length} answer(s) not found in visible text (first 60 chars checked)`);
      } else {
        set("faq-consistency", "pass", `${questions.length} FAQ Q&A all match visible text`);
      }
    }
  }

  // scoring
  const factor = { pass: 1, warn: 0.5, fail: 0 };
  const checks = CHECK_DEFS.map((def) => {
    let r = results[def.id] || { status: "unknown", evidence: "" };
    if (privateMode && PRIVATE_SKIPPED_CHECKS.has(def.id)) {
      r = { status: "skipped", evidence: "skipped in private/internal mode (page does not want to be found)" };
    } else if (designSkipped.has(def.id)) {
      r = { status: "skipped", evidence: "skipped: deliberate design direction (ritual/single-tool page is short and link-light on purpose)" };
    }
    const earned = (r.status === "unknown" || r.status === "info" || r.status === "skipped") ? null : def.points * factor[r.status];
    return {
      id: def.id, dimension: def.dim, points: def.points, earned,
      scope: def.scope, severity: def.severity, evidenceLevel: def.evidence,
      status: r.status, evidence: r.evidence,
      title: { en: TEXT[def.id].en[0], zh: TEXT[def.id].zh[0] },
      fix: { en: TEXT[def.id].en[1], zh: TEXT[def.id].zh[1] },
    };
  });

  const dimensions = DIMENSIONS.map((d) => {
    const inDim = checks.filter((c) => c.dimension === d.id && c.earned !== null);
    const max = inDim.reduce((s, c) => s + c.points, 0);
    const got = inDim.reduce((s, c) => s + c.earned, 0);
    return {
      id: d.id, weight: d.weight, en: d.en, zh: d.zh,
      score: max === 0 ? null : Math.round((got / max) * 100),
    };
  });

  const known = dimensions.filter((d) => d.score !== null);
  const weightSum = known.reduce((s, d) => s + d.weight, 0);
  let score = weightSum === 0 ? 0
    : Math.round(known.reduce((s, d) => s + d.score * d.weight, 0) / weightSum);

  // Hard caps: fatal problems ceiling the total no matter how pretty
  // the rest is. Caps are reported, never silent.
  const caps = [];
  const cap = (limit, reason) => { if (score > limit) { caps.push({ limit, reason }); score = limit; } };
  if (typeof ctx.status === "number" && ctx.status >= 400) cap(30, `HTTP ${ctx.status}`);
  if (!privateMode && robotsMeta.includes("noindex")) cap(30, "noindex");
  if (!privateMode && robotsGroups && robotsBlocked(robotsGroups, "Googlebot", pagePath)) cap(35, "robots.txt blocks Googlebot");
  if (finalUrl.startsWith("http://")) cap(50, "no HTTPS");
  const scriptCount = (html.match(/<script\b/gi) || []).length;
  if (words < 40 && scriptCount >= 3) cap(60, "near-empty static HTML (CSR shell?)");

  // WAF / bot-wall: a 401/403/429 to our fetcher says nothing about the
  // site's SEO. Report no score instead of a fake low one.
  const blockedByWaf = [401, 403, 429].includes(ctx.status);
  if (blockedByWaf) score = null;
  const grade = score === null ? "—" : score >= 95 ? "A" : score >= 85 ? "B" : score >= 70 ? "C" : score >= 55 ? "D" : "F";

  const priorities = checks
    .filter((c) => c.status === "fail" || c.status === "warn")
    .map((c) => ({ ...c, lost: c.points - c.earned }))
    .sort((a, b) => b.lost - a.lost);

  const lead = leadCheck(html, { finalUrl });
  return {
    url: ctx.url || finalUrl, finalUrl, score, grade, dimensions, checks, priorities,
    unknownCount: checks.filter((c) => c.status === "unknown").length,
    caps, blockedByWaf, stack: detectStack(html),
    intent: {
      mode: intentMode, source: intentSource, suggested: detected.suggested,
      signals: detected.signals, pii: detected.pii,
      skippedChecks: privateMode ? [...PRIVATE_SKIPPED_CHECKS] : [],
      note: intentNote(intentMode, intentSource),
    },
    designDirection,
    // Independent subjects (v1.19.0): shown beside the three scores,
    // never folded into the SEO total (no double-counting). Lead
    // check runs in private mode too — lost orders matter there.
    aiReadiness: privateMode ? null : aiReadiness(checks),
    lead,
    // Taiwan local check: independent heuristic subject, never in
    // the SEO total; skipped in private mode (internal pages are
    // not trying to be shared to LINE).
    taiwan: privateMode ? null : taiwanCheck(html, { finalUrl, ogImageProbe: ctx.ogImageProbe }),
    layoutMap: buildLayoutMap(html, [...checks, ...lead.checks]),
    viaProxy: Boolean(ctx.viaProxy),
    auditedAt: new Date().toISOString(),
  };
}

export function gradeLabel(score, lang = "en") {
  if (typeof score !== "number" || !Number.isFinite(score)) return lang === "zh" ? "無法評分" : "No score";
  const en = score >= 95 ? "Excellent" : score >= 85 ? "Good" : score >= 70 ? "Fair" : score >= 55 ? "Needs work" : "Critical";
  const zh = score >= 95 ? "優秀" : score >= 85 ? "良好" : score >= 70 ? "普通" : score >= 55 ? "需要改善" : "嚴重不足";
  return lang === "zh" ? zh : en;
}
