// site-type.js — what kind of site is this, can it receive traffic, and
// is it ready to monetize? Rule-based keyword scoring, zero dependencies,
// bilingual (en / zh-TW) plain-language output.
//
// Honesty rules baked in:
// - trafficReadiness measures "can this site receive and measure traffic"
//   (流量承接體質), never how much traffic it actually gets. We do not
//   guess visitor numbers without the owner's analytics access.
// - monetizationPlan refuses to suggest revenue paths until basic SEO /
//   first-screen problems are fixed (the gate). No commission rates are
//   hard-coded and no income is ever promised; every path carries a
//   disclosure reminder.

const TYPE_LABELS = {
  tool: { en: "Tool / calculator site", zh: "工具／計算網站" },
  content: { en: "Content / article site", zh: "內容／文章網站" },
  commerce: { en: "Commerce / product site", zh: "電商／商品網站" },
  divination: { en: "Divination / fortune site", zh: "占卜／運勢網站" },
  other: { en: "Other / unclear", zh: "其他／看不出來" },
};

// Keyword sets per type. Chinese terms match as substrings; English terms
// match on word boundaries so "price" does not fire inside other words.
const KEYWORDS = {
  tool: ["計算", "試算", "換算", "試算表", "calculator", "calculate", "converter", "計算機"],
  content: ["文章", "專欄", "部落格", "blog", "article", "專題報導", "閱讀更多", "read more"],
  commerce: [
    "價格", "型號", "冷氣", "冰箱", "洗衣機", "電視", "加入購物車", "立即購買",
    "特價", "優惠價", "product", "price", "add to cart", "buy now", "shop",
  ],
  divination: [
    "塔羅", "占卜", "卦", "運勢", "命書", "紫微", "星座", "抽牌", "牌面", "牌陣", "tarot",
    "horoscope", "astrology", "fortune",
  ],
};

// URL path hints, weaker than title/h1 but stronger than body text.
const URL_HINTS = {
  tool: ["calculator", "calc", "tool", "converter"],
  content: ["blog", "article", "post", "news"],
  commerce: ["product", "shop", "store", "item"],
  divination: ["tarot", "horoscope", "astrology", "fortune", "divination"],
};

function stripTags(html) {
  return String(html || "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ");
}

function extractTagText(html, tag) {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "gi");
  const out = [];
  let m;
  while ((m = re.exec(html)) !== null) out.push(stripTags(m[1]).trim());
  return out.filter(Boolean);
}

function keywordHit(textLower, keyword) {
  const kw = keyword.toLowerCase();
  if (/^[a-z0-9 ]+$/.test(kw)) {
    return new RegExp(`\\b${kw.replace(/ /g, "\\s+")}\\b`).test(textLower);
  }
  return textLower.includes(kw);
}

function countOccurrences(textLower, keyword) {
  const kw = keyword.toLowerCase();
  if (/^[a-z0-9 ]+$/.test(kw)) {
    const m = textLower.match(new RegExp(`\\b${kw.replace(/ /g, "\\s+")}\\b`, "g"));
    return m ? m.length : 0;
  }
  let count = 0;
  let idx = textLower.indexOf(kw);
  while (idx !== -1) {
    count += 1;
    idx = textLower.indexOf(kw, idx + kw.length);
  }
  return count;
}

// classifySite(html, url) — highest keyword score wins. Title/h1 hits
// weigh 4, URL hints 2, body hits 1 each (repeat occurrences add a little,
// capped). Form and long-paragraph signals add structural evidence.
// Too little signal, or a tie at the top, returns other/low rather than
// guessing.
export function classifySite(html, url = "") {
  const raw = String(html || "");
  const headZone = [
    ...extractTagText(raw, "title"),
    ...extractTagText(raw, "h1"),
  ].join(" ").toLowerCase();
  const bodyText = stripTags(raw);
  const bodyLower = bodyText.toLowerCase();
  const urlLower = String(url || "").toLowerCase();

  const scores = { tool: 0, content: 0, commerce: 0, divination: 0 };
  const evidence = { tool: [], content: [], commerce: [], divination: [] };

  for (const [type, keywords] of Object.entries(KEYWORDS)) {
    for (const kw of keywords) {
      if (headZone && keywordHit(headZone, kw)) {
        scores[type] += 4;
        evidence[type].push(`title/h1: ${kw}`);
      } else if (keywordHit(bodyLower, kw)) {
        const extra = Math.min(countOccurrences(bodyLower, kw) - 1, 2) * 0.5;
        scores[type] += 1 + extra;
        evidence[type].push(kw);
      }
    }
    for (const hint of URL_HINTS[type]) {
      if (urlLower.includes(hint)) {
        scores[type] += 2;
        evidence[type].push(`url: ${hint}`);
        break;
      }
    }
  }

  // Structural signal: a form you fill in and submit smells like a tool.
  const inputCount = (raw.match(/<input\b/gi) || []).length
    + (raw.match(/<select\b/gi) || []).length;
  const hasButton = /<button\b/i.test(raw) || /<input[^>]+type=["']?(submit|button)/i.test(raw);
  if (inputCount >= 1 && hasButton) {
    scores.tool += 3;
    evidence.tool.push(`form: ${inputCount} input(s) + button`);
  }

  // Structural signal: several long paragraphs smell like articles.
  const longParagraphs = extractTagText(raw, "p").filter((p) => p.length >= 80).length;
  if (longParagraphs >= 5) {
    scores.content += 4;
    evidence.content.push(`${longParagraphs} long paragraphs`);
  } else if (longParagraphs >= 3) {
    scores.content += 3;
    evidence.content.push(`${longParagraphs} long paragraphs`);
  } else if (longParagraphs >= 1) {
    scores.content += 1;
    evidence.content.push(`${longParagraphs} long paragraph(s)`);
  }

  // Price pattern is a strong commerce signal on its own.
  if (/NT\$\s?[\d,]+/.test(bodyText) || /\$\s?[\d,]{3,}/.test(bodyText)) {
    scores.commerce += 2;
    if (!evidence.commerce.includes("NT$ price")) evidence.commerce.push("NT$ price");
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topType, topScore] = ranked[0];
  const secondScore = ranked[1][1];

  if (topScore < 4 || topScore === secondScore) {
    return {
      type: "other",
      label: TYPE_LABELS.other,
      confidence: "low",
      evidence: evidence[topType].slice(0, 6),
    };
  }

  const margin = topScore - secondScore;
  const confidence = topScore >= 8 && margin >= 4 ? "high"
    : topScore >= 5 && margin >= 2 ? "medium"
    : "low";

  return {
    type: topType,
    label: TYPE_LABELS[topType],
    confidence,
    evidence: [...new Set(evidence[topType])].slice(0, 6),
  };
}

// detectTracking(html) — what measurement / monetization plumbing is
// already on the page. Pure pattern matching on the static HTML; tags
// injected later by a tag manager will not be seen (GTM itself will).
const AFFILIATE_HREF = /(shopee\.|momoshop\.|amazon\.[^"'\s]*[?&]tag=|linkprice|ichannels|affiliate|[?&](aff_id|affiliate_id|ref_id|partner_id)=)/i;

export function detectTracking(html) {
  const raw = String(html || "");
  const text = stripTags(raw);
  const evidence = [];

  const ga4Match = raw.match(/\bG-[A-Z0-9]{6,}\b/);
  const ga4 = Boolean(ga4Match) || /googletagmanager\.com\/gtag/i.test(raw);
  if (ga4Match) evidence.push(`GA4: ${ga4Match[0]}`);
  else if (ga4) evidence.push("GA4: gtag.js loader");

  const gtmMatch = raw.match(/\bGTM-[A-Z0-9]{4,}\b/);
  const gtm = Boolean(gtmMatch);
  if (gtm) evidence.push(`GTM: ${gtmMatch[0]}`);

  const adsenseMatch = raw.match(/ca-pub-\d+/);
  const adsense = Boolean(adsenseMatch);
  if (adsense) evidence.push(`AdSense: ${adsenseMatch[0]}`);

  const hrefs = [...raw.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
  const affiliateLinks = hrefs.filter((h) => AFFILIATE_HREF.test(h)).length;
  if (affiliateLinks > 0) evidence.push(`${affiliateLinks} affiliate link(s)`);

  const hasDisclosure = /(分潤|佣金|廣告揭露|贊助揭露|affiliate disclosure|disclosure)/i.test(text);
  if (hasDisclosure) evidence.push("affiliate/ads disclosure text found");

  const hasPrivacy = hrefs.some((h) => /privacy/i.test(h))
    || /(隱私權|隱私政策|privacy policy)/i.test(text);
  if (hasPrivacy) evidence.push("privacy policy link/text found");

  return { ga4, gtm, adsense, affiliateLinks, hasDisclosure, hasPrivacy, evidence };
}

// trafficReadiness(report, tracking) — can this site receive search /
// social traffic and measure it? This is about plumbing (tracking,
// sitemap, robots, title, social cards), NOT about how many visitors
// the site gets; we never invent traffic numbers.
export function trafficReadiness(report, tracking) {
  const checks = Array.isArray(report?.checks) ? report.checks : [];
  const byId = new Map(checks.map((c) => [c.id, c]));

  // Worst status of a group wins; a missing or unknown check is a warn
  // and says so, instead of silently passing.
  const groupStatus = (ids) => {
    const missing = ids.filter((id) => !byId.has(id) || byId.get(id).status === "unknown");
    if (missing.length === ids.length) {
      return { status: "warn", note: `not checked: ${ids.join(", ")}（未檢測：${ids.join("、")}）` };
    }
    const statuses = ids.filter((id) => byId.has(id)).map((id) => byId.get(id).status);
    const status = statuses.includes("fail") ? "fail"
      : statuses.includes("warn") || missing.length > 0 ? "warn"
      : "pass";
    const detail = ids
      .filter((id) => byId.has(id))
      .map((id) => `${id}: ${byId.get(id).status}`)
      .join(", ");
    return { status, note: missing.length ? `${detail}; not checked: ${missing.join(", ")}` : detail };
  };

  const t = tracking || {};
  const trackingItem = (t.ga4 || t.gtm)
    ? {
        status: "pass",
        evidence: `Analytics installed (${[t.ga4 && "GA4", t.gtm && "GTM"].filter(Boolean).join(" + ")}), so you can see where visitors come from.（已裝流量分析，看得到訪客從哪來。）`,
      }
    : t.adsense
      ? {
          status: "warn",
          evidence: "AdSense is present but no GA4/GTM was found: ads may run, but you cannot see where traffic comes from.（有廣告碼但沒找到流量分析：看不到訪客從哪來。）",
        }
      : {
          status: "fail",
          evidence: "No GA4/GTM found: even if visitors arrive, you cannot measure them.（沒找到流量分析碼：有人來也量不到。）",
        };

  const sitemap = groupStatus(["sitemap"]);
  const robots = groupStatus(["robots-txt", "robots-meta"]);
  const title = groupStatus(["title"]);
  const og = groupStatus(["og-basic", "og-image"]);

  const items = [
    {
      id: "tracking",
      status: trackingItem.status,
      label: { en: "Traffic measurement (GA4/GTM)", zh: "流量量測（GA4／GTM）" },
      evidence: trackingItem.evidence,
    },
    {
      id: "sitemap",
      status: sitemap.status,
      label: { en: "Sitemap for search engines", zh: "Sitemap（給搜尋引擎的地圖）" },
      evidence: sitemap.note,
    },
    {
      id: "robots",
      status: robots.status,
      label: { en: "Search engines allowed in (robots)", zh: "搜尋引擎進得來（robots）" },
      evidence: robots.note,
    },
    {
      id: "title-intent",
      status: title.status,
      label: { en: "Page title says what this is", zh: "標題講清楚這頁是什麼" },
      evidence: title.note,
    },
    {
      id: "og",
      status: og.status,
      label: { en: "Social share card (Open Graph)", zh: "分享到社群有圖有標題（OG）" },
      evidence: og.note,
    },
  ];

  const points = { pass: 20, warn: 10, fail: 0 };
  const score = items.reduce((sum, item) => sum + points[item.status], 0);

  return {
    score,
    items,
    note: {
      en: "This score is about readiness to receive and measure traffic, not about how many visitors you get.",
      zh: "這是「流量承接體質」分數：網站接不接得住、量不量得到流量，不是流量數字本身。",
    },
  };
}

const DISCLOSURE_REMINDER = {
  en: "Always label affiliate/ads clearly (disclosure) and never promise income; commission rates vary by program and change over time.",
  zh: "分潤與廣告一定要清楚揭露，不要保證收益；佣金比例依各平台規定、會變動，以平台公告為準。",
};

function withDisclosure(warning) {
  return {
    en: `${warning.en} ${DISCLOSURE_REMINDER.en}`,
    zh: `${warning.zh} ${DISCLOSURE_REMINDER.zh}`,
  };
}

const PATHS = {
  tool: [
    {
      id: "tool-context-affiliate",
      title: { en: "Contextual affiliate links below the result", zh: "結果區下方放情境延伸導流" },
      placement: {
        en: "Under the calculation result, link to products/services the result naturally leads to.",
        zh: "放在算完的結果下方，連到跟結果自然相關的商品或服務。",
      },
      warning: withDisclosure({
        en: "Never put ads between the input fields and the calculate button; that breaks the tool and the trust.",
        zh: "輸入欄與計算按鈕之間禁止放廣告，會弄壞工具也弄壞信任。",
      }),
    },
    {
      id: "tool-own-advanced",
      title: { en: "Your own advanced report / pro tool", zh: "自有進階報告／進階工具" },
      placement: {
        en: "Offer a deeper paid report or pro version right after the free result.",
        zh: "免費結果出來後，順勢提供更深入的付費報告或進階版。",
      },
      warning: withDisclosure({
        en: "Keep the free tool genuinely useful; a crippled free version kills repeat visits.",
        zh: "免費版要真的好用，故意做爛只會讓人不再回來。",
      }),
    },
    {
      id: "tool-display-ads",
      title: { en: "Display ads below the result", zh: "結果區下方展示廣告" },
      placement: {
        en: "One display slot below the result area, after the user got their answer.",
        zh: "使用者拿到答案後，在結果區下方放一個展示廣告位。",
      },
      warning: withDisclosure({
        en: "Ads above the tool or covering it will cost more users than they earn.",
        zh: "廣告壓在工具上方或蓋住工具，趕走的人比賺到的多。",
      }),
    },
  ],
  commerce: [
    {
      id: "commerce-model-affiliate",
      title: { en: "Affiliate links on model/product cards", zh: "型號卡放分潤連結" },
      placement: {
        en: "On each model card, link out to retailers where that exact model can be bought.",
        zh: "每張型號卡連到買得到該型號的通路。",
      },
      warning: withDisclosure({
        en: "Mark links as non-official, show the date each price was checked, and remind readers prices differ by retailer.",
        zh: "要標示非官方連結、寫明價格查詢日期，並提醒各通路售價不同、以購買通路報價為準。",
      }),
    },
    {
      id: "commerce-comparison",
      title: { en: "Price-comparison guide pages", zh: "比價導購頁" },
      placement: {
        en: "Comparison pages that help readers pick, with retailer links beside each option.",
        zh: "做幫人挑選的比價頁，每個選項旁邊放通路連結。",
      },
      warning: withDisclosure({
        en: "Do not name one retailer as the standard price; channels price and charge installation differently.",
        zh: "不要把任一通路當標準價；各通路售價與安裝自費都不同。",
      }),
    },
  ],
  divination: [
    {
      id: "divination-own-report",
      title: { en: "Your own paid digital report first", zh: "自有付費數位報告優先" },
      placement: {
        en: "After the free reading, offer a deeper personal report (e.g. yearly outlook) as the main paid product.",
        zh: "免費解讀後，主推更深入的個人付費報告（例如流年命書）。",
      },
      warning: withDisclosure({
        en: "Label readings as entertainment/reference, not professional advice or guaranteed outcomes.",
        zh: "解讀要標明娛樂參考性質，不是專業建議、也不保證結果。",
      }),
    },
    {
      id: "divination-native-ads",
      title: { en: "Low-intrusion native ads at the result page footer", zh: "結果頁尾低干擾原生廣告" },
      placement: {
        en: "One quiet native slot at the very bottom of the result page.",
        zh: "結果頁最下方放一個安靜的原生廣告位。",
      },
      warning: withDisclosure({
        en: "Avoid full-screen popups and unrelated finance ads; they clash with the mood and the trust.",
        zh: "避開蓋版彈窗與無關的金融廣告，會破壞氣氛與信任。",
      }),
    },
  ],
  content: [
    {
      id: "content-topic-affiliate",
      title: { en: "Topic-related books / courses / tools affiliate", zh: "主題相關書籍／課程／工具聯盟" },
      placement: {
        en: "Inside or right after articles, recommend resources on the same topic.",
        zh: "文章內或文末推薦同主題的書、課程或工具。",
      },
      warning: withDisclosure({
        en: "Only recommend things you would stand behind; off-topic links read as spam.",
        zh: "只推你敢背書的東西；離題連結看起來就像垃圾廣告。",
      }),
    },
    {
      id: "content-display-ads",
      title: { en: "Display ads in the later half of articles", zh: "文章中後段展示廣告" },
      placement: {
        en: "Mid-to-late article slots, after the reader is already engaged.",
        zh: "放在文章中後段，讀者已經讀進去之後。",
      },
      warning: withDisclosure({
        en: "At low traffic, display ads mostly slow the page down; earn readers first.",
        zh: "流量低時展示廣告多半只是拖慢速度，先累積讀者再說。",
      }),
    },
  ],
  other: [
    {
      id: "other-build-topic-first",
      title: { en: "Build a clear topic and traffic first", zh: "先累積主題與流量再選" },
      placement: {
        en: "Pick one clear topic, publish for it, and revisit monetization once readers show up.",
        zh: "先選一個清楚主題持續發表，有讀者了再回頭選變現方式。",
      },
      warning: withDisclosure({
        en: "Without a clear topic, every monetization path converts poorly.",
        zh: "主題不清楚時，任何變現方式效果都不好。",
      }),
    },
    {
      id: "other-general-affiliate",
      title: { en: "General affiliate catalogs", zh: "通用聯盟目錄" },
      placement: {
        en: "Browse general affiliate catalogs for offers matching whatever your pages already cover.",
        zh: "從通用聯盟目錄挑跟現有頁面主題沾得上邊的商品。",
      },
      warning: withDisclosure({
        en: "Treat this as a placeholder until the site type is clear.",
        zh: "站型還沒清楚前，這只是過渡做法。",
      }),
    },
  ],
};

// monetizationPlan({ report, siteType, tracking, designChecks })
// The gate comes first: if the site is blocked, scores under 60, has a
// hard cap, a broken first screen, or a failing title/h1, paths is empty
// and prerequisites say what to fix before thinking about revenue.
export function monetizationPlan({ report, siteType, tracking, designChecks = [] } = {}) {
  const reasons = [];
  const prerequisites = [];
  const checks = Array.isArray(report?.checks) ? report.checks : [];
  const byId = new Map(checks.map((c) => [c.id, c]));
  const design = Array.isArray(designChecks) ? designChecks : [];

  if (report?.blockedByWaf || report?.score == null) {
    reasons.push({
      en: "We could not measure this site (blocked or no score), so monetization advice would be guessing.",
      zh: "這個網站量不到（被擋下或沒有分數），這時候談變現只是瞎猜。",
    });
    prerequisites.push({
      en: "Make sure the site loads normally for visitors and search engines, then re-run the audit.",
      zh: "先確認網站對訪客與搜尋引擎都正常開啟，再重跑一次檢測。",
    });
  } else if (report.score < 60) {
    reasons.push({
      en: `SEO score is ${report.score} (below 60): fix the basics before adding revenue features.`,
      zh: `SEO 分數 ${report.score}（低於 60）：先把基本功修好，再談賺錢功能。`,
    });
    prerequisites.push({
      en: "Work through the P0/P1 fixes in the action plan until the score reaches at least 60.",
      zh: "先照行動清單修 P0／P1，把分數拉到至少 60。",
    });
  }

  const caps = Array.isArray(report?.caps) ? report.caps : [];
  if (caps.length > 0) {
    const capText = caps.map((c) => c.reason).filter(Boolean).join("; ");
    reasons.push({
      en: `A fatal problem caps the score${capText ? ` (${capText})` : ""}; revenue work waits until it is gone.`,
      zh: `有致命問題把分數壓住${capText ? `（${capText}）` : ""}，先解除再談變現。`,
    });
    prerequisites.push({
      en: "Remove the fatal cap first (e.g. noindex, blocked crawler, missing HTTPS).",
      zh: "先解除致命上限（例如 noindex、擋搜尋引擎、沒 HTTPS）。",
    });
  }

  const firstScreenFail = design.find(
    (c) => (c.id === "d-first-screen" || c.id === "r-first-screen") && c.status === "fail",
  );
  if (firstScreenFail) {
    reasons.push({
      en: "The first screen is broken (visitors cannot see the main content/action), so ads or affiliate links would land on a page people bounce from.",
      zh: "首屏壞掉了（訪客看不到主要內容或操作），這時候放廣告或分潤連結只會落在沒人停留的頁面。",
    });
    prerequisites.push({
      en: "Fix the first screen so the main content and action are visible without hunting.",
      zh: "先修好首屏，讓主要內容與操作一眼就看得到。",
    });
  }

  const titleOrH1Fail = ["title", "h1"].filter((id) => byId.get(id)?.status === "fail");
  if (titleOrH1Fail.length > 0) {
    reasons.push({
      en: `The page ${titleOrH1Fail.join(" and ")} fails: search engines and visitors cannot tell what this page is.`,
      zh: `頁面的 ${titleOrH1Fail.join(" 與 ")} 不合格：搜尋引擎和訪客都看不出這頁在講什麼。`,
    });
    prerequisites.push({
      en: "Give the page a clear title and H1 that say what it offers.",
      zh: "先給頁面一個講清楚用途的標題與 H1。",
    });
  }

  // Disclosure / privacy gaps are prerequisites in both branches: they
  // must be fixed before monetizing, and flagged even after the gate.
  if (tracking && tracking.hasDisclosure === false) {
    prerequisites.push({
      en: "Add a clear affiliate/ads disclosure before placing any paid links.",
      zh: "放任何分潤或廣告連結前，先加上清楚的揭露說明。",
    });
  }
  if (tracking && tracking.hasPrivacy === false) {
    prerequisites.push({
      en: "Add a privacy policy page; ad and affiliate programs expect one.",
      zh: "補上隱私權政策頁；廣告與聯盟平台通常會要求。",
    });
  }

  if (reasons.length > 0) {
    return { gate: { pass: false, reasons }, paths: [], prerequisites };
  }

  const type = typeof siteType === "string" ? siteType : siteType?.type;
  const paths = PATHS[type] || PATHS.other;
  return {
    gate: {
      pass: true,
      reasons: [{
        en: "Basics look healthy enough to start monetizing carefully.",
        zh: "基本功夠穩，可以開始小心地做變現了。",
      }],
    },
    paths,
    prerequisites,
  };
}
