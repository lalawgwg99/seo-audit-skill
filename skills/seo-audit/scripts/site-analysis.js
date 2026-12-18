// site-analysis.js — whole-site findings computed from crawl data:
// broken internal links, redirecting pages, orphan pages, duplicate
// titles/descriptions, canonical pointing elsewhere, hreflang without
// a reciprocal link, and internal-link depth from the home page.
// Everything is bounded by the sample: the boundary note says so, and
// findings only claim what the sampled pages prove.

function attr(tag, name) {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}
const norm = (raw, base) => {
  try {
    const u = new URL(raw, base);
    u.hash = "";
    if (u.pathname.length > 1 && u.pathname.endsWith("/")) u.pathname = u.pathname.slice(0, -1);
    return u.toString();
  } catch { return null; }
};

export function extractPageMeta(html, pageUrl) {
  const h = String(html || "");
  const title = (h.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "")
    .replace(/<[^>]+>/g, "").trim();
  let description = "";
  for (const m of h.matchAll(/<meta\b[^>]*>/gi)) {
    if ((attr(m[0], "name") || "").toLowerCase() === "description") {
      description = attr(m[0], "content") || "";
    }
  }
  const canonicals = [];
  const hreflangs = [];
  for (const m of h.matchAll(/<link\b[^>]*>/gi)) {
    const rel = (attr(m[0], "rel") || "").toLowerCase();
    const href = attr(m[0], "href");
    if (!href) continue;
    if (rel.includes("canonical")) canonicals.push(norm(href, pageUrl));
    if (rel.includes("alternate") && attr(m[0], "hreflang")) {
      hreflangs.push({ lang: attr(m[0], "hreflang"), href: norm(href, pageUrl) });
    }
  }
  const origin = (() => { try { return new URL(pageUrl).origin; } catch { return null; } })();
  const links = new Set();
  for (const m of h.matchAll(/<a\b[^>]*>/gi)) {
    const href = attr(m[0], "href");
    if (!href || /^(mailto:|tel:|javascript:|#)/i.test(href)) continue;
    const abs = norm(href, pageUrl);
    if (abs && origin && new URL(abs).origin === origin) links.add(abs);
  }
  return { title, description, canonicals: canonicals.filter(Boolean),
    hreflangs: hreflangs.filter((x) => x.href), links: [...links] };
}

const F = (id, severity, title, count, examples, note) =>
  ({ id, severity, title, count, examples: examples.slice(0, 5), note });

export function analyzeSite(pages, { homeUrl = null } = {}) {
  const ok = pages.filter((p) => p.report && p.html);
  const failed = pages.filter((p) => !p.report);
  const metas = new Map(ok.map((p) => [norm(p.url), extractPageMeta(p.html, p.url)]));
  const sampled = new Set(pages.map((p) => norm(p.url)));
  const home = norm(homeUrl || ok[0]?.url || "");

  // Inbound internal links within the sample.
  const inbound = new Map([...sampled].map((u) => [u, 0]));
  for (const [from, meta] of metas) {
    for (const to of meta.links) {
      if (to !== from && inbound.has(to)) inbound.set(to, inbound.get(to) + 1);
    }
  }

  // Link depth BFS from home over sampled pages.
  const depth = new Map();
  if (home && metas.has(home)) {
    depth.set(home, 0);
    const queue = [home];
    while (queue.length) {
      const cur = queue.shift();
      for (const to of metas.get(cur)?.links || []) {
        if (metas.has(to) && !depth.has(to)) {
          depth.set(to, depth.get(cur) + 1);
          queue.push(to);
        }
      }
    }
  }
  const depths = [...depth.values()];
  const deepPages = [...depth.entries()].filter(([, d]) => d > 3).map(([u]) => u);
  const unreachable = ok.map((p) => norm(p.url)).filter((u) => u !== home && !depth.has(u));

  const dupGroups = (key) => {
    const groups = new Map();
    for (const [url, meta] of metas) {
      const v = (meta[key] || "").trim().toLowerCase();
      if (!v) continue;
      if (!groups.has(v)) groups.set(v, []);
      groups.get(v).push(url);
    }
    return [...groups.values()].filter((g) => g.length > 1);
  };
  const dupTitles = dupGroups("title");
  const dupDescs = dupGroups("description");

  const orphans = ok.map((p) => norm(p.url))
    .filter((u) => u !== home && (inbound.get(u) || 0) === 0);
  const broken = failed.map((p) => norm(p.url))
    .filter((u) => (inbound.get(u) || 0) > 0);
  const redirecting = ok.filter((p) => p.finalUrl && norm(p.finalUrl) !== norm(p.url))
    .map((p) => norm(p.url));
  const canonicalElsewhere = [];
  const canonicalMultiple = [];
  for (const [url, meta] of metas) {
    if (meta.canonicals.length > 1) canonicalMultiple.push(url);
    if (meta.canonicals.length && !meta.canonicals.includes(url)) canonicalElsewhere.push(url);
  }
  const hreflangBroken = [];
  for (const [url, meta] of metas) {
    for (const alt of meta.hreflangs) {
      const target = metas.get(alt.href);
      if (target && !target.hreflangs.some((x) => x.href === url)) {
        hreflangBroken.push(url);
        break;
      }
    }
  }

  // Internal-link structure (heuristic only): dead ends (linked to,
  // but link nowhere inside the sample) and whether a hub page exists
  // (one page linking out to much of the sample, usually home or a
  // section index). This describes link shape; it is NOT a topic
  // weight or citation-probability score.
  const outToSampled = new Map();
  for (const [from, meta] of metas) {
    outToSampled.set(from, meta.links.filter((to) => to !== from && sampled.has(to)).length);
  }
  const deadEnds = ok.map((p) => norm(p.url))
    .filter((u) => u !== home && (inbound.get(u) || 0) > 0 && (outToSampled.get(u) || 0) === 0);
  let hub = null;
  for (const [url, out] of outToSampled) {
    if (!hub || out > hub.outlinks) {
      hub = { url, outlinks: out, inlinks: inbound.get(url) || 0 };
    }
  }
  const hubThreshold = Math.max(5, Math.ceil(ok.length / 2));
  const hasHub = Boolean(hub && ok.length >= 5 && hub.outlinks >= hubThreshold);
  const linkStructure = {
    sampledPages: ok.length,
    orphanPages: orphans.length,
    orphanExamples: orphans.slice(0, 5),
    deadEndPages: deadEnds.length,
    deadEndExamples: deadEnds.slice(0, 5),
    hub: hasHub ? hub : null,
    hubCandidate: hub,
    note: {
      en: "Link structure is a heuristic over the sampled pages (orphans, dead ends, hub). It is not a topic-weight score and not a citation probability; unsampled pages can change the picture.",
      zh: "內鏈結構是抽樣頁面算出的啟發式檢查（孤兒頁、死路頁、hub 頁），不是主題權重分數、也不是被引用機率；沒抽到的頁面可能改變結果。",
    },
  };

  const findings = [
    F("broken-links", "high",
      { en: "Broken internal links (sampled targets that failed)", zh: "壞掉的內部連結（抽樣中抓不到的目標頁）" },
      broken.length, broken,
      { en: "Only targets inside the sample were verified; unsampled links were not checked.",
        zh: "只驗證了抽樣範圍內的目標頁；沒抽到的連結沒有檢查。" }),
    F("redirect-pages", "medium",
      { en: "Sampled pages that redirect elsewhere", zh: "會跳轉到別處的抽樣頁面" },
      redirecting.length, redirecting,
      { en: "Internal links and sitemaps should point at the final URL, not through a redirect.",
        zh: "內部連結與 sitemap 應該直接指向最終網址，不要繞一層跳轉。" }),
    F("orphan-pages", "medium",
      { en: "Orphan pages (no sampled page links to them)", zh: "孤兒頁（抽樣頁面裡沒有任何一頁連到它）" },
      orphans.length, orphans,
      { en: "Within this sample. A page linked only from unsampled pages can look orphaned here.",
        zh: "以本次抽樣為準。只被沒抽到的頁面連到的頁，在這裡會看起來像孤兒頁。" }),
    F("dup-title", "medium",
      { en: "Duplicate title groups", zh: "標題重複的頁面組" },
      dupTitles.length, dupTitles.flat(),
      { en: "Pages sharing one title compete with each other in search results.",
        zh: "共用同一個標題的頁面，會在搜尋結果裡互相搶位置。" }),
    F("dup-description", "low",
      { en: "Duplicate meta description groups", zh: "描述（meta description）重複的頁面組" },
      dupDescs.length, dupDescs.flat(),
      { en: "Identical descriptions make search snippets indistinguishable.",
        zh: "描述一模一樣，搜尋結果看起來分不出差別。" }),
    F("canonical-elsewhere", "medium",
      { en: "Canonical pointing at a different URL", zh: "Canonical 指向別的網址的頁面" },
      canonicalElsewhere.length, canonicalElsewhere,
      { en: "Sometimes intentional (syndication, variants). Check it is not a template mistake.",
        zh: "有時是故意的（轉載、變體頁）。確認不是版型寫死造成的錯誤。" }),
    F("canonical-multiple", "high",
      { en: "Pages with multiple canonical tags", zh: "有多個 canonical 標籤的頁面" },
      canonicalMultiple.length, canonicalMultiple,
      { en: "Search engines may ignore all of them when canonicals conflict.",
        zh: "canonical 互相衝突時，搜尋引擎可能全部不理。" }),
    F("hreflang-not-reciprocal", "medium",
      { en: "Hreflang without a reciprocal link back", zh: "hreflang 沒有互惠回連的頁面" },
      hreflangBroken.length, hreflangBroken,
      { en: "Only judged when both language versions are inside the sample.",
        zh: "只在兩個語言版本都進了抽樣時才判斷。" }),
    F("dead-end-pages", "low",
      { en: "Dead-end pages (linked to, but link nowhere in the sample)", zh: "死路頁（有人連進來，但它沒連去抽樣內的任何頁）" },
      deadEnds.length, deadEnds,
      { en: "Readers and crawlers arrive and stop. Link dead ends onward to related pages.",
        zh: "讀者和爬蟲進來就停住了。幫死路頁加上連往相關頁面的連結。" }),
    F("no-hub-page", "low",
      { en: "No hub page found in the sample", zh: "抽樣內找不到 hub 頁" },
      ok.length >= 5 && !hasHub ? 1 : 0, hub ? [hub.url] : [],
      { en: `No sampled page links out to at least ${hubThreshold} sampled pages. A hub (home or section index) helps crawlers and readers reach everything. Heuristic only.`,
        zh: `沒有一頁連到至少 ${hubThreshold} 個抽樣頁。hub 頁（首頁或分類索引）能幫爬蟲和讀者到達各處。這只是啟發式判斷。` }),
    F("deep-pages", "low",
      { en: "Pages deeper than 3 clicks from home", zh: "離首頁超過 3 次點擊的頁面" },
      deepPages.length, deepPages,
      { en: "Depth counted over sampled internal links only.",
        zh: "深度只用抽樣頁面之間的內部連結計算。" }),
  ].filter((f) => f.count > 0);

  return {
    sampledPages: ok.length,
    findings,
    linkStructure,
    linkDepth: {
      maxDepth: depths.length ? Math.max(...depths) : 0,
      reachablePages: depth.size,
      unreachablePages: unreachable.length,
      unreachableExamples: unreachable.slice(0, 5),
    },
    boundary: {
      en: "Site analysis uses the sampled pages only (web: up to 20; CLI --crawl: your page limit). Unsampled pages can change orphan/depth/broken-link verdicts.",
      zh: "全站分析只用抽樣到的頁面（網頁版最多 20 頁；CLI --crawl 依你設的上限）。沒抽到的頁面可能改變孤兒頁／深度／壞連結的判斷。",
    },
  };
}
