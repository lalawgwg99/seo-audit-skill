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
