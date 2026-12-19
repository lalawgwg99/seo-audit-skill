// intent.js — page-intent detection: public site vs internal/private page.
//
// The audit's default standard assumes a public page that wants to be
// found. An internal tool page (delivery routes, rosters, admin panels)
// deliberately says noindex and carries personal data; scoring it with
// the public standard produces harmful advice ("remove noindex", "add
// a sitemap") that would push personal data into search indexes.
// Detection is a suggestion with stated evidence — the user can always
// override (web toggle / CLI --public / --private).

// Checks that only make sense for a page that wants to be found/shared.
// In private mode they are skipped (not scored, never in the fix list).
export const PRIVATE_SKIPPED_CHECKS = new Set([
  "canonical", "robots-meta", "robots-txt", "sitemap",
  "title", "meta-description", "heading-order", "content-length",
  "internal-links", "link-text", "landmarks", "favicon",
  "json-ld", "schema-fields", "review-markup", "entity-signals",
  "faq-consistency", "jsonld-visible",
  "og-basic", "og-image", "twitter-card",
  "ai-search-bots", "ai-training-bots", "llms-txt",
]);

function metaContent(html, key, kind = "name") {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const t of tags) {
    const m = t.match(new RegExp(kind + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
    const v = m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
    if (v && v.toLowerCase() === key.toLowerCase()) {
      const c = t.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      return c ? (c[1] ?? c[2] ?? c[3] ?? "") : "";
    }
  }
  return null;
}

function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

// Personal-data shapes on the page (heuristic, counts only — the actual
// values are never copied into the report).
export function scanPii(html) {
  const text = visibleText(html);
  const phones = (text.match(/(?:\+?886[-\s]?)?09\d{2}[-\s]?\d{3}[-\s]?\d{3}/g) || []).length
    + (text.match(/\(0\d\)\s?\d{3,4}[-\s]?\d{4}/g) || []).length;
  const addresses = (text.match(/[一-鿿]{2,}(?:路|街|巷|弄)[一-鿿0-9]{0,6}號/g) || []).length;
  const emails = (text.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || []).length;
  return { phones, addresses, emails, heuristic: true };
}

const INTERNAL_WORDS = /外送|路線|班表|排班|內部|後台|管理|名冊|客戶|訂單|庫存|打卡|internal|admin|dashboard|roster|delivery route/i;

// detectIntent(html, { headers, sitemap }) ->
// { suggested: "private"|"public", signals: [{id,en,zh}], pii }
export function detectIntent(html, { headers = {}, sitemap = null } = {}) {
  const signals = [];
  const robotsMeta = (metaContent(html, "robots") || "").toLowerCase();
  const xRobots = String(headers["x-robots-tag"] || headers["X-Robots-Tag"] || "").toLowerCase();
  const noindex = robotsMeta.includes("noindex") || xRobots.includes("noindex");
  if (noindex) signals.push({
    id: "noindex",
    en: `Page says noindex (${robotsMeta.includes("noindex") ? "robots meta" : "X-Robots-Tag"}) — it asks search engines to stay out`,
    zh: `頁面寫了 noindex（${robotsMeta.includes("noindex") ? "robots meta" : "X-Robots-Tag"}），主動要求搜尋引擎不要收錄`,
  });
  if (sitemap && !sitemap.found) signals.push({
    id: "no-sitemap", en: "No sitemap found", zh: "找不到 sitemap",
  });
  const hasOg = Boolean(metaContent(html, "og:title", "property") || metaContent(html, "og:image", "property"));
  if (!hasOg) signals.push({
    id: "no-og", en: "No Open Graph share tags", zh: "沒有 OG 分享標籤",
  });
  const hasLd = /application\/ld\+json/i.test(html);
  if (!hasLd) signals.push({
    id: "no-jsonld", en: "No structured data (JSON-LD)", zh: "沒有結構化資料（JSON-LD）",
  });
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
  const internalWord = INTERNAL_WORDS.test(title) || INTERNAL_WORDS.test(visibleText(html).slice(0, 4000));
  if (internalWord) signals.push({
    id: "internal-words", en: "Title/content reads like an internal tool (routes, roster, admin…)",
    zh: "標題或內容像內部工具（路線、班表、後台等）",
  });
  const pii = scanPii(html);
  const piiHits = pii.phones + pii.addresses;
  if (piiHits > 0) signals.push({
    id: "pii-shapes",
    en: `Personal-data shapes on the page (heuristic count: ${pii.phones} phone-like, ${pii.addresses} address-like; values not copied)`,
    zh: `頁面有個資型態（啟發式計數：電話型 ${pii.phones} 處、地址型 ${pii.addresses} 處；不複製內容）`,
  });

  // noindex is the deliberate signal; the rest corroborate. Without
  // noindex we never auto-switch — a public page missing OG/sitemap is
  // just an unfinished public page.
  const corroborating = signals.filter((s) => s.id !== "noindex").length;
  const suggested = noindex && (corroborating >= 2 || piiHits > 0) ? "private" : "public";
  return { suggested, signals, pii };
}

export function intentNote(mode, source) {
  if (mode === "private") return {
    en: `Private/internal mode${source === "auto" ? " (auto-detected, you can switch above)" : ""}: this page looks like it does not want to be found, so search/share checks are skipped — only security headers, personal-data exposure, performance and basic usability are scored. Never remove noindex from a page like this.`,
    zh: `隱私／內部模式${source === "auto" ? "（自動判定，可在上方切換）" : ""}：這頁看起來不想被找到，所以搜尋與分享類檢查全部跳過——只查安全標頭、個資外露、效能與基本可用性。這種頁面絕不要拿掉 noindex。`,
  };
  return {
    en: "Public mode: scored as a page that wants to be found and shared.",
    zh: "公開模式：以「想被搜尋、想被分享」的頁面標準打分。",
  };
}

// --- Design-direction detection (v1.18.0 phase 2) ---
// Infers what the developer was going for, so deliberate choices are
// not scored as mistakes: a dual-theme site legitimately carries two
// palettes, a ritual page is short on purpose, a single-page tool has
// few internal links by design. Heuristic only: adjustments apply
// solely on strong signals, every adjustment is stated in the report,
// and forcing "public site" mode turns adjustments off. Security,
// personal-data and genuinely broken things are never excused.

const DIVINATION_WORDS = /占卜|塔羅|易經|卦象|抽籤|求籤|運勢|命書|紫微|tarot|divination|fortune/i;
const RITUAL_WORDS = /抽牌|翻牌|擲筊|搖籤|點燈|儀式|靜心|冥想|ritual|draw a card/i;
const COMMERCE_WORDS = /加入購物車|結帳|立即購買|add to cart|checkout|buy now/i;
const TOOL_WORDS = /試算|計算機|產生器|轉換|查詢工具|calculator|generator|converter/i;

function luminance(hex) {
  const m = String(hex).match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function detectDesignDirection(html, cssTexts = []) {
  const css = [html, ...cssTexts].join("\n");
  const text = visibleText(html);
  const signals = [];
  const add = (id, en, zh) => signals.push({ id, en, zh });

  const dualTheme = /prefers-color-scheme\s*:\s*(dark|light)/i.test(css)
    || /\[data-theme/i.test(css) || /data-theme\s*=/i.test(html)
    || /class\s*=\s*["'][^"']*\b(dark|light)-mode\b/i.test(html);
  if (dualTheme) add("dual-theme",
    "Dual theme detected (prefers-color-scheme / data-theme) — two palettes are deliberate",
    "偵測到雙主題（prefers-color-scheme／data-theme），兩套色票是故意設計");

  const bgMatch = css.match(/(?:body|:root|html)[^{]*\{[^}]*?(?:background(?:-color)?|--bg|--background)\s*:\s*(#[0-9a-f]{6})/i);
  const bgLum = bgMatch ? luminance(bgMatch[1]) : null;
  const dark = bgLum !== null && bgLum < 0.18;
  if (dark) add("dark-bg",
    `Dark background (${bgMatch[1]}) — dark immersive direction`,
    `深色背景（${bgMatch[1]}），深色沉浸方向`);

  const serif = /font-family\s*:[^;}]*\b(serif|songti|ming|noto serif|宋體|明體)\b/i.test(css);
  if (serif) add("serif", "Serif typeface — editorial/minimal direction",
    "襯線字體，極簡書式方向");

  const divination = DIVINATION_WORDS.test(text) || DIVINATION_WORDS.test(html.slice(0, 20000));
  const ritual = RITUAL_WORDS.test(text);
  if (divination) add("divination", "Divination/entertainment vocabulary on the page",
    "頁面有占卜娛樂詞彙");
  if (ritual) add("ritual", "Ritual interaction vocabulary (draw/flip/shake…)",
    "儀式互動詞彙（抽牌、翻牌、搖籤等）");

  const commerce = COMMERCE_WORDS.test(text)
    || /(NT\$|\$)\s?\d[\d,]*(\.\d+)?/.test(text) && /購物車|cart/i.test(html);
  if (commerce) add("commerce", "Commerce signals (cart/checkout/price)",
    "電商訊號（購物車、結帳、價格）");

  const formCount = (html.match(/<form\b/gi) || []).length;
  const inputCount = (html.match(/<input\b/gi) || []).length;
  const linkCount = (html.match(/<a\b[^>]*href/gi) || []).length;
  const toolWords = TOOL_WORDS.test(text);
  const singleTool = (formCount >= 1 && inputCount >= 1 && linkCount <= 12) || (toolWords && linkCount <= 12);
  if (singleTool) add("single-tool",
    `Single-page tool shape (${formCount} form(s), ${inputCount} input(s), ${linkCount} links)`,
    `單頁工具型態（${formCount} 個表單、${inputCount} 個輸入框、${linkCount} 個連結）`);

  const purpose = divination ? "entertainment"
    : commerce ? "commerce"
    : singleTool ? "tool"
    : linkCount >= 20 ? "content" : "unknown";
  const visual = dark ? "dark-immersive"
    : serif ? "minimal-editorial" : "unknown";
  const interaction = ritual || divination ? "ritual-flow"
    : singleTool ? "single-page-tool"
    : linkCount >= 20 ? "multi-page-content" : "unknown";

  // Strong = at least two independent signals pointing the same way,
  // or one unambiguous structural signal (dual theme).
  const strong = dualTheme
    || (divination && (ritual || dark))
    || (singleTool && toolWords);
  const adjustments = [];
  if (strong && dualTheme) adjustments.push({
    id: "palette-dual-theme",
    en: "Palette limit doubled: a dual-theme site carries two palettes on purpose. Force public mode to turn this off.",
    zh: "配色上限加倍：雙主題站本來就帶兩套色票，是故意設計。切公開站模式可關閉此調整。",
  });
  if (strong && (interaction === "ritual-flow" || interaction === "single-page-tool")) adjustments.push({
    id: "short-page",
    en: "Content-length and internal-link checks skipped: a ritual/single-tool page is short and link-light on purpose. Force public mode to turn this off.",
    zh: "內容字數與內鏈檢查跳過：儀式頁／單頁工具本來就短、連結少，是故意設計。切公開站模式可關閉此調整。",
  });
  if (dark) adjustments.push({
    id: "dark-contrast-note",
    en: "Dark direction noted: contrast is judged on same-rule colour pairs only, never against an assumed white background.",
    zh: "已辨識深色方向：對比只用同規則配對判斷，不拿白底假設來扣分。",
  });

  const purposeLabel = {
    entertainment: ["entertainment/divination", "占卜娛樂"],
    commerce: ["commerce", "電商"], tool: ["tool", "工具"],
    content: ["content", "內容"], unknown: ["unclear", "不明確"],
  }[purpose];
  const visualLabel = {
    "dark-immersive": ["dark immersive", "深色沉浸"],
    "minimal-editorial": ["minimal editorial", "極簡書式"],
    unknown: ["unclear", "不明確"],
  }[visual];
  const interactionLabel = {
    "ritual-flow": ["ritual flow", "儀式流程"],
    "single-page-tool": ["single-page tool", "單頁工具"],
    "multi-page-content": ["multi-page content", "多頁內容"],
    unknown: ["unclear", "不明確"],
  }[interaction];
  return {
    purpose, visual, interaction, dualTheme, dark,
    confidence: strong ? "strong" : "weak",
    signals, adjustments,
    summary: {
      en: `We read this site as ${purposeLabel[0]} / ${visualLabel[0]} / ${interactionLabel[0]} (signal ${strong ? "strong" : "weak"} — a heuristic, not a fact). ${strong ? "Deliberate choices below are not scored as mistakes." : "Signals are weak, so the public standard applies as-is."} Wrong read? Switch the mode above.`,
      zh: `我們判斷這站是${purposeLabel[1]}／${visualLabel[1]}／${interactionLabel[1]}（訊號${strong ? "強" : "弱"}，是啟發式推斷、不是事實）。${strong ? "下面故意這樣設計的地方不扣分。" : "訊號弱，照公開標準打分。"}判斷錯了，點上方切換。`,
    },
  };
}
