// subjects.js — derived subject scores: AI readiness + lead capture.
// Both are INDEPENDENT subjects shown beside SEO/design/security.
// They deliberately do NOT feed back into the SEO total: the AI items
// already count inside SEO dimensions, so counting them again would
// double-count and inflate/deflate the calibrated total. Unknown /
// skipped / info checks are excluded from denominators, never faked.

const factor = { pass: 1, warn: 0.5, fail: 0 };

function scoreOf(items) {
  const scored = items.filter((c) => c.status in factor);
  if (!scored.length) return null;
  const max = scored.reduce((s, c) => s + (c.weight || 1), 0);
  const got = scored.reduce((s, c) => s + (c.weight || 1) * factor[c.status], 0);
  return Math.round((got / max) * 100);
}

// AI readiness = "can AI search find you, and can it read you".
// Built only from checks the engine already verified. This is NOT an
// AI-visibility / citation probability score: nobody can measure that
// from one page fetch, and Google states there is no GEO shortcut.
const AI_ITEMS = [
  ["ai-search-bots", 3],   // AI search crawlers not blocked
  ["json-ld", 2],          // machine-readable structure exists
  ["entity-signals", 2],   // who is behind the site
  ["schema-fields", 2],    // product/review/video fields complete
  ["faq-consistency", 2],  // FAQ markup matches visible text
  ["jsonld-visible", 1],   // schema names match visible text
  ["og-basic", 1],         // share/AI preview title+description
  ["og-image", 1],
  ["content-length", 1],   // enough visible text to read
  ["heading-order", 1],    // structure a machine can follow
];

export function aiReadiness(checks = []) {
  const byId = new Map(checks.map((c) => [c.id, c]));
  const items = AI_ITEMS
    .map(([id, weight]) => {
      const c = byId.get(id);
      return c ? { id, weight, status: c.status, evidence: c.evidence, title: c.title } : null;
    })
    .filter(Boolean);
  const llms = byId.get("llms-txt");
  return {
    score: scoreOf(items),
    items,
    llmsTxt: llms ? { status: llms.status, evidence: llms.evidence } : null,
    note: {
      en: "AI readiness only checks whether AI search can find and read this page (crawlers allowed, structure complete, markup matches visible text). It does not promise citations or rankings — Google states basic SEO is the method and there is no GEO shortcut. llms.txt is optional and not scored.",
      zh: "AI 就緒度只查「AI 搜尋找不找得到你、讀不讀得懂」：爬蟲沒被擋、結構完整、標記與可見文字一致。不保證被引用、不保證排名——Google 官方明說基礎 SEO 就是方法、沒有 GEO 秘訣。llms.txt 是選配，不計分。",
    },
  };
}

// --- Lead capture ("漏單檢查") -------------------------------------
// Can a customer actually reach you, and would you know? Heuristic
// only: we can see whether analytics/pixel code is installed and
// whether a form has somewhere to go. We never submit forms and
// cannot prove the back office received anything.
function attr(tag, name) {
  const m = tag.match(new RegExp(name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

export function leadCheck(html, { finalUrl = "" } = {}) {
  const checks = [];
  const add = (id, weight, status, evidence, en, zh, fixEn, fixZh) =>
    checks.push({ id, weight, status, evidence, title: { en, zh }, fix: { en: fixEn, zh: fixZh } });

  const ga4 = /gtag\(\s*['"]config['"]\s*,\s*['"]G-[A-Z0-9]+/i.test(html)
    || /googletagmanager\.com\/gtag\/js\?id=G-/i.test(html);
  const gtm = /googletagmanager\.com\/gtm\.js\?id=GTM-/i.test(html) || /GTM-[A-Z0-9]{4,}/.test(html);
  const pixel = /connect\.facebook\.net\/[^"']*fbevents\.js/i.test(html) || /fbq\(\s*['"]init['"]/i.test(html);
  const otherAnalytics = /plausible\.io\/js|cloudflareinsights\.com|umami/i.test(html);
  const installed = [ga4 && "GA4", gtm && "GTM", pixel && "Meta Pixel", otherAnalytics && "other analytics"].filter(Boolean);
  if (installed.length) {
    add("lead-analytics", 3, "pass", { en: `installed: ${installed.join(", ")} (code presence only — receipt not verified)`, zh: `已安裝：${installed.join("、")}（只確認程式碼存在，後台有沒有收到未驗證）` },
      "Analytics / pixel installed", "流量統計／廣告像素有裝",
      "Keep it, and confirm events arrive in the GA4/Pixel console — code presence alone does not prove receipt.",
      "保持安裝，並到 GA4／Pixel 後台確認事件真的有進來——有裝程式碼不代表後台有收到。");
  } else {
    add("lead-analytics", 3, "warn", { en: "no GA4/GTM/Meta Pixel code found on this page", zh: "這頁找不到 GA4／GTM／Meta Pixel 程式碼" },
      "Analytics / pixel installed", "流量統計／廣告像素有裝",
      "Install GA4 (free) so you can see whether anyone arrives and converts. Without it, lost orders are invisible.",
      "裝 GA4（免費），才看得到有沒有人來、有沒有成交。沒裝，漏單了也看不見。");
  }

  const forms = html.match(/<form\b[^>]*>/gi) || [];
  if (!forms.length) {
    add("lead-form", 3, "unknown", { en: "no form on this page (may live on a contact page — not checked here)", zh: "這頁沒有表單（可能在聯絡頁，這裡沒查）" },
      "Form can reach you", "表單送得到你手上",
      "If customers should enquire by form, add one with a working HTTPS action and test it yourself end to end.",
      "若客人該用表單詢問，加一個 action 正常的表單，自己完整送一次測試。");
  } else {
    const actions = forms.map((f) => (attr(f, "action") || "").trim());
    const jsAction = actions.some((a) => /^javascript:/i.test(a));
    const httpAction = actions.some((a) => /^http:\/\//i.test(a)) && finalUrl.startsWith("https://");
    const emptyAction = actions.filter((a) => !a).length;
    if (jsAction || httpAction) {
      add("lead-form", 3, "fail",
        { en: `${forms.length} form(s); ${jsAction ? "javascript: action" : "http action on https page"} — submissions may silently fail`, zh: `${forms.length} 個表單；${jsAction ? "action 是 javascript:" : "https 頁面卻送去 http"}，送出可能默默失敗` },
        "Form can reach you", "表單送得到你手上",
        "Point the form action at a real HTTPS endpoint. We never submit your form — test it yourself after fixing.",
        "表單 action 指向真正的 HTTPS 端點。我們不會代送表單——修完自己送一次測試。");
    } else if (emptyAction === forms.length) {
      add("lead-form", 3, "warn",
        { en: `${forms.length} form(s) with no action — may be JS-handled (heuristic, cannot verify receipt)`, zh: `${forms.length} 個表單沒寫 action，可能是 JS 處理（啟發式，無法驗證有沒有收到）` },
        "Form can reach you", "表單送得到你手上",
        "No action often means JavaScript handles it. Send a test enquiry yourself and confirm it arrives.",
        "沒寫 action 常是 JS 處理。自己送一筆測試詢問，確認真的有收到。");
    } else {
      add("lead-form", 3, "pass",
        { en: `${forms.length} form(s) with action present (not submitted by us — receipt not verified)`, zh: `${forms.length} 個表單 action 存在（我們沒有代送，有沒有收到未驗證）` },
        "Form can reach you", "表單送得到你手上",
        "Action exists. Still send yourself a test enquiry monthly; endpoints break silently.",
        "action 存在。還是每月自己送一筆測試，端點壞掉不會通知你。");
    }
  }

  const tel = /href\s*=\s*["']?tel:/i.test(html);
  const mail = /href\s*=\s*["']?mailto:/i.test(html);
  const line = /href\s*=\s*["'][^"']*(lin\.ee|line\.me|page\.line\.me)/i.test(html);
  const contact = [tel && "phone (tel:)", mail && "email (mailto:)", line && "LINE"].filter(Boolean);
  if (contact.length) {
    add("lead-contact", 2, "pass", { en: `clickable contact: ${contact.join(", ")}`, zh: `點得下去的聯絡方式：${contact.join("、")}` },
      "Clickable contact channel", "聯絡方式點得下去",
      "Keep at least one tappable channel (phone/LINE) visible on mobile.",
      "手機上至少留一個點得下去的聯絡方式（電話／LINE）。");
  } else {
    add("lead-contact", 2, "fail", { en: "no tel:/mailto:/LINE link found on this page", zh: "這頁找不到電話／信箱／LINE 連結" },
      "Clickable contact channel", "聯絡方式點得下去",
      "Add a tappable phone, email or LINE link. A contact method customers cannot tap is a lost order.",
      "加上點得下去的電話、信箱或 LINE 連結。客人點不下去的聯絡方式，就是漏掉的訂單。");
  }

  return {
    score: scoreOf(checks),
    checks,
    note: {
      en: "Lead check is heuristic: it sees whether tracking code is installed and whether forms/contact links have somewhere to go. It never submits forms and cannot prove your back office received anything — send yourself a test enquiry to confirm.",
      zh: "漏單檢查是啟發式：只看統計程式有沒有裝、表單與聯絡連結有沒有去處。絕不代送表單，也不能證明後台真的收到——自己送一筆測試詢問才算數。",
    },
  };
}

// --- Taiwan local check ("台灣在地檢查") ------------------------------
// Independent subject, never folded into the SEO total. Heuristic:
// it reads the page HTML (plus an optional og:image reachability
// probe: true = image fetched, false = missing/not an image,
// null/undefined = not probed or unverifiable, never penalised).
// It cannot simulate LINE's actual preview or cache, cannot see
// external CSS font stacks, and does not judge whether the business
// targets Taiwan — pages with no Chinese content get unknown items
// excluded from the denominator instead of a fake low score.
function metaProp(html, prop) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const p = attr(tag, "property") || attr(tag, "name");
    if (p && p.toLowerCase() === prop) return attr(tag, "content");
  }
  return null;
}

export function taiwanCheck(html, { finalUrl = "", ogImageProbe = undefined, cssText = "" } = {}) {
  const checks = [];
  const add = (id, weight, status, evidence, en, zh, fixEn, fixZh) =>
    checks.push({ id, weight, status, evidence, title: { en, zh }, fix: { en: fixEn, zh: fixZh } });
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const hasChinese = cjk >= 20;

  // 1. LINE share image: LINE reads og:image like Facebook; a missing,
  // relative or unreachable image means the shared link shows no card.
  const ogImage = metaProp(html, "og:image");
  const ogW = Number(metaProp(html, "og:image:width")) || 0;
  const ogH = Number(metaProp(html, "og:image:height")) || 0;
  if (!ogImage) {
    add("tw-line-share", 3, "fail",
      { en: "no og:image — links shared to LINE show no preview card", zh: "沒有 og:image，連結傳到 LINE 不會出現預覽卡" },
      "LINE share image (og:image)", "LINE 分享圖（og:image）",
      "Add og:image at 1200x630 with og:image:width/height declared. LINE caches previews, so test with a fresh URL parameter after fixing.",
      "加上 1200×630 的 og:image 並宣告寬高。LINE 會快取預覽，修完用新參數網址測試。");
  } else if (ogImageProbe === false) {
    add("tw-line-share", 3, "fail",
      { en: `og:image declared but the file could not be fetched as an image: ${ogImage}`, zh: `og:image 有宣告，但抓不到圖片檔：${ogImage}` },
      "LINE share image (og:image)", "LINE 分享圖（og:image）",
      "Fix the og:image URL so it returns a real image file (not a 404 or an HTML fallback page).",
      "修好 og:image 網址，讓它回傳真正的圖片檔（不是 404 或 HTML 假頁）。");
  } else {
    const relative = !/^https?:\/\//i.test(ogImage);
    const insecure = /^http:\/\//i.test(ogImage) && finalUrl.startsWith("https://");
    const dimsOk = ogW >= 1200 && ogH >= 630;
    const probeNote = ogImageProbe === true
      ? { en: "image file fetched OK", zh: "圖片檔抓得到" }
      : { en: "reachability not probed on this path (not penalised)", zh: "此路徑未探測圖片可達性（不扣分）" };
    if (relative || insecure || !dimsOk) {
      const why = relative ? { en: "relative URL (LINE may not resolve it)", zh: "相對路徑（LINE 可能解析不到）" }
        : insecure ? { en: "http image on an https page", zh: "https 頁面卻用 http 圖片" }
        : { en: `declared size ${ogW || "?"}x${ogH || "?"} (want 1200x630 declared)`, zh: `宣告尺寸 ${ogW || "?"}×${ogH || "?"}（應宣告 1200×630）` };
      add("tw-line-share", 3, "warn",
        { en: `${why.en}; ${probeNote.en}`, zh: `${why.zh}；${probeNote.zh}` },
        "LINE share image (og:image)", "LINE 分享圖（og:image）",
        "Use an absolute https og:image URL at 1200x630 and declare og:image:width/height.",
        "og:image 用完整的 https 網址、1200×630，並宣告寬高。");
    } else {
      add("tw-line-share", 3, "pass",
        { en: `og:image ${ogW}x${ogH} declared, absolute https; ${probeNote.en}. LINE's actual preview/cache is not simulated.`,
          zh: `og:image 已宣告 ${ogW}×${ogH}、完整 https 網址；${probeNote.zh}。LINE 實際預覽與快取未模擬。` },
        "LINE share image (og:image)", "LINE 分享圖（og:image）",
        "Keep it. After changing the image, share a URL with a fresh parameter — LINE caches the old preview.",
        "保持現狀。換圖後用新參數網址分享，LINE 會快取舊預覽。");
    }
  }

  // 2. Language declaration: zh-Hant / zh-TW tells search and browsers
  // this is Traditional Chinese for Taiwan, not generic/simplified.
  // (?<![-\w]) so data-default-lang="zh" is not mistaken for lang.
  const langAttr = (html.match(/<html\b[^>]*?(?<![-\w])lang\s*=\s*(?:"([^"]*)"|'([^']*)')/i) || []).slice(1).find(Boolean) || "";
  if (!hasChinese && !/^zh/i.test(langAttr)) {
    add("tw-lang", 2, "unknown",
      { en: `lang="${langAttr || "(none)"}", little Chinese content — Taiwan targeting not judged`, zh: `lang="${langAttr || "（未宣告）"}"，中文內容少，不判斷是否主攻台灣` },
      "Traditional Chinese declared (lang)", "宣告繁體中文（lang）",
      "If this page targets Taiwan, declare lang=\"zh-Hant\" (or zh-TW).",
      "若這頁主攻台灣，宣告 lang=\"zh-Hant\"（或 zh-TW）。");
  } else if (/^zh-(hant|tw|hk|mo)\b/i.test(langAttr)) {
    add("tw-lang", 2, "pass",
      { en: `lang="${langAttr}" declares Traditional Chinese`, zh: `lang="${langAttr}" 已宣告繁體中文` },
      "Traditional Chinese declared (lang)", "宣告繁體中文（lang）",
      "Keep it.", "保持現狀。");
  } else if (/^zh-(hans|cn|sg)\b/i.test(langAttr)) {
    add("tw-lang", 2, "fail",
      { en: `lang="${langAttr}" declares Simplified Chinese on a Chinese page`, zh: `lang="${langAttr}" 宣告的是簡體中文` },
      "Traditional Chinese declared (lang)", "宣告繁體中文（lang）",
      "For Taiwan readers declare lang=\"zh-Hant\" and use Traditional characters.",
      "給台灣讀者看請宣告 lang=\"zh-Hant\" 並使用繁體字。");
  } else {
    add("tw-lang", 2, "warn",
      { en: `lang="${langAttr || "(none)"}" does not declare Traditional Chinese (heuristic)`, zh: `lang="${langAttr || "（未宣告）"}" 沒宣告繁體中文（啟發式）` },
      "Traditional Chinese declared (lang)", "宣告繁體中文（lang）",
      "Declare lang=\"zh-Hant\" (or zh-TW) so search engines and browsers treat this as Traditional Chinese.",
      "宣告 lang=\"zh-Hant\"（或 zh-TW），搜尋與瀏覽器才知道這是繁體中文。");
  }

  // 3. Traditional-Chinese font stack (heuristic: page HTML + inline
  // styles only; external CSS is not read here, so "not found" is a
  // warning to check, never a fail).
  const tcFont = /noto\s*(sans|serif)\s*tc|microsoft\s*jhenghei|pingfang\s*tc|source\s*han\s*(sans|serif)\s*tw|dfkai-sb|pmingliu/i.test(html + "\n" + cssText);
  if (!hasChinese) {
    add("tw-font", 2, "unknown",
      { en: "little Chinese content — font stack not judged", zh: "中文內容少，不判斷字型" },
      "Traditional Chinese font stack", "繁中字型設定",
      "If the page adds Chinese, include a TC font (Noto Sans TC / Microsoft JhengHei / PingFang TC) in the stack.",
      "若頁面加中文，字型堆疊請含繁中字型（Noto Sans TC／微軟正黑體／蘋方繁）。");
  } else if (tcFont) {
    add("tw-font", 2, "pass",
      { en: "TC font found in page HTML or same-origin CSS", zh: "頁面 HTML 或同源 CSS 有繁中字型" },
      "Traditional Chinese font stack", "繁中字型設定",
      "Keep the TC font in the stack so glyphs render in Traditional forms.",
      "字型堆疊保留繁中字型，字形才會是繁體寫法。");
  } else {
    add("tw-font", 2, "warn",
      { en: "no TC font name in page HTML or same-origin CSS (heuristic — cross-origin CSS is not read)", zh: "頁面 HTML 與同源 CSS 找不到繁中字型名（啟發式——跨域 CSS 未讀）" },
      "Traditional Chinese font stack", "繁中字型設定",
      "Check your CSS font stack includes Noto Sans TC, Microsoft JhengHei or PingFang TC; without it some devices fall back to Simplified glyph forms.",
      "確認 CSS 字型堆疊有 Noto Sans TC、微軟正黑體或蘋方繁；沒有的話部分裝置會用簡體字形顯示。");
  }

  // 4. Taiwan contact channel: LINE link or a Taiwan-format phone.
  const line = /href\s*=\s*["'][^"']*(lin\.ee|line\.me|page\.line\.me)/i.test(html);
  const twPhone = /href\s*=\s*["']tel:\+?886/i.test(html)
    || /href\s*=\s*["']tel:0[2-9]\d{7,9}/i.test(html);
  const found = [line && "LINE", twPhone && "Taiwan phone (tel:)"].filter(Boolean);
  if (found.length) {
    add("tw-contact", 2, "pass",
      { en: `found: ${found.join(", ")}`, zh: `找到：${found.join("、")}` },
      "LINE / Taiwan phone contact", "LINE／台灣電話聯絡方式",
      "Keep at least one tappable LINE or phone link visible on mobile.",
      "手機上至少留一個點得下去的 LINE 或電話連結。");
  } else if (hasChinese) {
    add("tw-contact", 2, "warn",
      { en: "no LINE link or Taiwan-format tel: link on this page (heuristic — contact may live on another page)", zh: "這頁沒有 LINE 連結或台灣格式電話連結（啟發式——聯絡方式可能在別頁）" },
      "LINE / Taiwan phone contact", "LINE／台灣電話聯絡方式",
      "Taiwan customers expect LINE or a tappable phone number. Add one where they can reach it in one tap.",
      "台灣客人習慣 LINE 或點了就打的電話。在一鍵可達處加上。");
  } else {
    add("tw-contact", 2, "unknown",
      { en: "little Chinese content — Taiwan contact not judged", zh: "中文內容少，不判斷台灣聯絡方式" },
      "LINE / Taiwan phone contact", "LINE／台灣電話聯絡方式",
      "If you sell to Taiwan, add a LINE link or tappable Taiwan phone number.",
      "若賣給台灣客人，加 LINE 連結或點得下去的台灣電話。");
  }

  return {
    score: scoreOf(checks),
    checks,
    ogImageProbe: ogImageProbe ?? null,
    note: {
      en: "Taiwan check is an independent heuristic subject, not part of the SEO total. It reads page HTML plus same-origin CSS (cross-origin CSS fonts are not seen), and LINE's actual preview/cache is not simulated — share the link to LINE once to confirm. Pages with little Chinese content are not judged on Taiwan targeting.",
      zh: "台灣在地檢查是獨立科目、啟發式，不併入 SEO 總分。只讀頁面 HTML 與同源 CSS（跨域 CSS 的字型看不到），LINE 實際預覽與快取未模擬——自己傳一次到 LINE 確認最準。中文內容少的頁面不判斷是否主攻台灣。",
    },
  };
}
