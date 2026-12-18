// autofix.js — mechanical, low-risk fixes only. Pure functions, zero deps,
// shared by the CLI (bin/autofix.mjs) and the web fix-pack download.
//
// Safety rules (see docs/autofix.md):
// - Only add what's missing; never rewrite visible copy, titles or headings.
// - Content judgement (copy, title rewrites, alt meaning) is listed for a
//   human, never silently invented. Placeholders are marked TODO.
// - Idempotent: running on already-fixed files returns zero changes.
// - Nothing here writes files or opens PRs; callers show the diff first
//   and only apply after the user confirms.

export const AUTOFIX_CATALOG = [
  { id: "meta-description", en: "Meta description skeleton (from first paragraph, else TODO)", zh: "搜尋摘要骨架（取首段文字，沒有就留 TODO）" },
  { id: "canonical", en: "Canonical link", zh: "標準網址（canonical）" },
  { id: "og-basic", en: "Open Graph title/description/type/url", zh: "Open Graph 標題/描述/類型/網址" },
  { id: "twitter-card", en: "Twitter/X card tags", zh: "Twitter/X 卡片標籤" },
  { id: "json-ld", en: "JSON-LD WebSite skeleton", zh: "JSON-LD 網站骨架" },
  { id: "viewport", en: "Mobile viewport meta", zh: "手機 viewport" },
  { id: "lang", en: "html lang attribute", zh: "html 語言屬性" },
  { id: "favicon", en: "Favicon link (when an icon file exists)", zh: "Favicon 連結（有圖示檔時）" },
  { id: "img-alt", en: "Image alt placeholder from filename (human must confirm)", zh: "圖片 alt 佔位（由檔名產生，需人工確認）" },
  { id: "robots-txt", en: "robots.txt with Sitemap line", zh: "robots.txt 加 Sitemap 行" },
  { id: "sitemap", en: "sitemap.xml from the HTML files present", zh: "依現有 HTML 產生 sitemap.xml" },
  { id: "security-headers", en: "Safe security headers in _headers (no CSP auto-added)", zh: "_headers 安全標頭（不自動加 CSP）" },
];

export const MANUAL_ONLY = [
  { id: "title", en: "Title wording", zh: "標題文案" },
  { id: "h1", en: "H1 / heading wording and order", zh: "H1 與標題階層文案" },
  { id: "content-length", en: "Page content depth", zh: "內容深度" },
  { id: "img-alt-meaning", en: "Whether alt text actually describes the image", zh: "alt 是否真的描述圖片" },
  { id: "og-image", en: "Share image (1200×630) creation", zh: "分享圖製作" },
  { id: "csp", en: "Content-Security-Policy (can break the site if guessed)", zh: "CSP（猜錯會弄壞網站）" },
];

const escAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const stripTags = (html) => html
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
  .replace(/\s+/g, " ").trim();

function titleOf(html) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? stripTags(m[1]) : "";
}
function metaContent(html, attr, name) {
  const re = new RegExp(`<meta[^>]+${attr}\\s*=\\s*["']${name}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  return tag?.match(/content\s*=\s*["']([^"']*)["']/i)?.[1] ?? null;
}
function firstParagraph(html) {
  const body = html.match(/<body[\s\S]*?<\/body>/i)?.[0] ?? html;
  for (const m of body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const t = stripTags(m[1]);
    if (t.length >= 30) return t;
  }
  return "";
}
function pageUrl(siteUrl, path) {
  if (!siteUrl) return null;
  const base = siteUrl.replace(/\/$/, "");
  if (path === "index.html") return `${base}/`;
  if (path.endsWith("/index.html")) return `${base}/${path.slice(0, -"index.html".length)}`;
  return `${base}/${path}`;
}
function insertIntoHead(html, lines) {
  if (!lines.length) return html;
  const block = lines.map((l) => `  ${l}`).join("\n") + "\n";
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${block}</head>`);
  if (/<head[^>]*>/i.test(html)) return html.replace(/(<head[^>]*>)/i, `$1\n${block}`);
  return block + html;
}

function fixHtml(path, html, ctx, fixes, manual) {
  let out = html;
  const head = [];
  const title = titleOf(out);
  const url = pageUrl(ctx.siteUrl, path);
  const add = (id, detail) => fixes.push({ id, path, detail });

  // lang
  if (/<html(?![^>]*\blang\s*=)[^>]*>/i.test(out)) {
    const cjk = (stripTags(out).match(/[一-鿿]/g) || []).length;
    const lang = cjk > 20 ? "zh-Hant" : "en";
    out = out.replace(/<html(?=[\s>])/i, `<html lang="${lang}"`);
    add("lang", `lang="${lang}"`);
  }
  // viewport
  if (!/<meta[^>]+name\s*=\s*["']viewport["']/i.test(out)) {
    head.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
    add("viewport", "width=device-width, initial-scale=1");
  }
  // meta description
  let description = metaContent(out, "name", "description");
  if (!description) {
    const para = firstParagraph(out);
    description = para ? para.slice(0, 150) : "TODO: 一句話介紹這一頁（50–80 字）";
    head.push(`<meta name="description" content="${escAttr(description)}">`);
    add("meta-description", para ? "from first paragraph" : "TODO skeleton");
    if (!para) manual.push({ id: "meta-description", path, note: { en: "Fill in the TODO description.", zh: "把 TODO 描述填好。" } });
  }
  // canonical
  if (!/<link[^>]+rel\s*=\s*["']canonical["']/i.test(out)) {
    if (url) { head.push(`<link rel="canonical" href="${escAttr(url)}">`); add("canonical", url); }
    else manual.push({ id: "canonical", path, note: { en: "Needs --site-url to know the canonical URL.", zh: "需要 --site-url 才知道標準網址。" } });
  }
  // Open Graph
  const og = [];
  if (!metaContent(out, "property", "og:title") && title) og.push(`<meta property="og:title" content="${escAttr(title)}">`);
  if (!metaContent(out, "property", "og:description") && description) og.push(`<meta property="og:description" content="${escAttr(description)}">`);
  if (!metaContent(out, "property", "og:type")) og.push('<meta property="og:type" content="website">');
  if (!metaContent(out, "property", "og:url") && url) og.push(`<meta property="og:url" content="${escAttr(url)}">`);
  if (og.length) { head.push(...og); add("og-basic", og.map((t) => t.match(/property="([^"]+)"/)[1]).join(", ")); }
  // Twitter card
  const tw = [];
  const hasOgImage = !!metaContent(out, "property", "og:image");
  if (!metaContent(out, "name", "twitter:card")) tw.push(`<meta name="twitter:card" content="${hasOgImage ? "summary_large_image" : "summary"}">`);
  if (!metaContent(out, "name", "twitter:title") && title) tw.push(`<meta name="twitter:title" content="${escAttr(title)}">`);
  if (!metaContent(out, "name", "twitter:description") && description) tw.push(`<meta name="twitter:description" content="${escAttr(description)}">`);
  if (tw.length) { head.push(...tw); add("twitter-card", tw.map((t) => t.match(/name="([^"]+)"/)[1]).join(", ")); }
  // JSON-LD skeleton
  if (!/<script[^>]+type\s*=\s*["']application\/ld\+json["']/i.test(out) && title) {
    const ld = { "@context": "https://schema.org", "@type": "WebSite", name: title, ...(url ? { url } : {}) };
    head.push(`<script type="application/ld+json">${JSON.stringify(ld)}</script>`);
    add("json-ld", "WebSite skeleton");
  }
  // favicon link (only when an icon file exists in the repo)
  if (!/<link[^>]+rel\s*=\s*["'][^"']*icon/i.test(out) && ctx.iconPath) {
    head.push(`<link rel="icon" href="/${escAttr(ctx.iconPath)}">`);
    add("favicon", `/${ctx.iconPath}`);
  }
  out = insertIntoHead(out, head);

  // img alt placeholders from filenames — flagged for human confirmation
  const altFixes = [];
  out = out.replace(/<img\b([^>]*)>/gi, (tag, attrs) => {
    if (/\balt\s*=/i.test(attrs)) return tag;
    const src = attrs.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1] || "";
    const stem = src.split("/").pop().replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim();
    const alt = /^(img|image|photo|pic|dsc|screenshot)\s*\d*$/i.test(stem) ? "" : stem;
    altFixes.push(src || "(no src)");
    return `<img${attrs} alt="${escAttr(alt)}">`;
  });
  if (altFixes.length) {
    add("img-alt", `${altFixes.length} image(s)`);
    manual.push({
      id: "img-alt", path,
      note: {
        en: `Alt placeholders from filenames for: ${altFixes.join(", ")}. Confirm each describes the image, or use alt="" if decorative.`,
        zh: `以下圖片 alt 由檔名產生，請逐張確認是否符合圖片內容，裝飾圖改 alt=""：${altFixes.join("、")}`,
      },
    });
  }
  return out;
}

const SAFE_HEADERS = [
  ["X-Content-Type-Options", "nosniff"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["X-Frame-Options", "SAMEORIGIN"],
  ["Permissions-Policy", "camera=(), microphone=(), geolocation=()"],
];

function fixHeaders(existing, ctx, fixes) {
  const wanted = [...SAFE_HEADERS];
  if (ctx.siteUrl?.startsWith("https://")) wanted.push(["Strict-Transport-Security", "max-age=31536000"]);
  const present = new Set(
    [...(existing || "").matchAll(/^\s+([A-Za-z-]+)\s*:/gm)].map((m) => m[1].toLowerCase()),
  );
  const missing = wanted.filter(([name]) => !present.has(name.toLowerCase()));
  if (!missing.length) return existing;
  const block = `/*\n${missing.map(([n, v]) => `  ${n}: ${v}`).join("\n")}\n`;
  fixes.push({ id: "security-headers", path: "_headers", detail: missing.map(([n]) => n).join(", ") });
  if (!existing) return block;
  return existing.endsWith("\n") ? existing + block : existing + "\n" + block;
}

/**
 * planFixes(files, { siteUrl }) — files: Map or plain object path -> text.
 * Returns { changes: [{path, before, after}], fixes: [{id, path, detail}],
 *           manual: [{id, path, note:{en,zh}}] }
 * Pure: inputs are never mutated.
 */
export function planFixes(files, { siteUrl = null } = {}) {
  const map = files instanceof Map ? new Map(files) : new Map(Object.entries(files));
  const fixes = [];
  const manual = [];
  const changes = [];
  const iconPath = [...map.keys()].find((p) =>
    /(^|\/)(favicon\.(svg|ico|png)|icon\.(svg|png))$/i.test(p)) || null;
  const ctx = { siteUrl, iconPath };

  for (const [path, content] of [...map.entries()].sort()) {
    if (!/\.html?$/i.test(path)) continue;
    const after = fixHtml(path, content, ctx, fixes, manual);
    if (after !== content) { changes.push({ path, before: content, after }); map.set(path, after); }
  }

  // robots.txt
  const robots = map.get("robots.txt");
  if (robots === undefined) {
    const sitemapLine = siteUrl ? `Sitemap: ${siteUrl.replace(/\/$/, "")}/sitemap.xml\n` : "";
    const after = `User-agent: *\nAllow: /\n${sitemapLine}`;
    changes.push({ path: "robots.txt", before: null, after });
    fixes.push({ id: "robots-txt", path: "robots.txt", detail: "created" });
    map.set("robots.txt", after);
  } else if (siteUrl && !/^Sitemap:/im.test(robots)) {
    const after = (robots.endsWith("\n") ? robots : robots + "\n")
      + `Sitemap: ${siteUrl.replace(/\/$/, "")}/sitemap.xml\n`;
    changes.push({ path: "robots.txt", before: robots, after });
    fixes.push({ id: "robots-txt", path: "robots.txt", detail: "Sitemap line added" });
    map.set("robots.txt", after);
  }

  // sitemap.xml from HTML files present
  if (siteUrl && !map.has("sitemap.xml")) {
    const urls = [...map.keys()].filter((p) => /\.html?$/i.test(p)).sort()
      .map((p) => `  <url><loc>${escAttr(pageUrl(siteUrl, p))}</loc></url>`);
    if (urls.length) {
      const after = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
      changes.push({ path: "sitemap.xml", before: null, after });
      fixes.push({ id: "sitemap", path: "sitemap.xml", detail: `${urls.length} URL(s)` });
      map.set("sitemap.xml", after);
    }
  }

  // _headers security headers
  const headersBefore = map.get("_headers") ?? null;
  const headersAfter = fixHeaders(headersBefore, ctx, fixes);
  if (headersAfter !== headersBefore) {
    changes.push({ path: "_headers", before: headersBefore, after: headersAfter });
    map.set("_headers", headersAfter);
  }

  return { changes, fixes, manual };
}

// Minimal unified diff (LCS on lines) — enough for preview and .patch
// packs. Common prefix/suffix are trimmed first (autofix edits are
// small), and a huge differing middle falls back to plain -/+ lines
// instead of an O(N x M) table that can OOM on a giant HTML file.
export function unifiedDiff(path, before, after) {
  let a = (before ?? "").split("\n");
  let b = (after ?? "").split("\n");
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head
    && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const headLines = a.slice(0, head).map((l) => ` ${l}`);
  const tailLines = tail ? a.slice(a.length - tail).map((l) => ` ${l}`) : [];
  a = a.slice(head, a.length - tail);
  b = b.slice(head, b.length - tail);
  if (a.length * b.length > 4_000_000) {
    return [`--- a/${path}`, `+++ b/${path}`, ...headLines,
      ...a.map((l) => `-${l}`), ...b.map((l) => `+${l}`), ...tailLines].join("\n");
  }
  const dp = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const lines = [`--- a/${path}`, `+++ b/${path}`, ...headLines];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { lines.push(`-${a[i++]}`); }
    else { lines.push(`+${b[j++]}`); }
  }
  while (i < a.length) lines.push(`-${a[i++]}`);
  while (j < b.length) lines.push(`+${b[j++]}`);
  lines.push(...tailLines);
  return lines.join("\n");
}

export function planToPatch(plan) {
  return plan.changes.map((c) => unifiedDiff(c.path, c.before, c.after)).join("\n\n") + "\n";
}

/** PR / report body, bilingual. jobIds: optional map fixId -> job id. */
export function prBody(plan, { siteUrl = null, lang = "zh", scores = null } = {}) {
  const L = lang === "en" ? "en" : "zh";
  const t = {
    zh: {
      title: "自動修復：機械性 SEO／安全項目",
      intro: "這支 PR 只補缺的標籤與設定檔，沒改任何可見文案、標題或內容。每一項都可以單獨 revert。",
      changed: "改了什麼", manual: "需要人工確認", none: "無",
      score: (b, a) => `首頁 SEO 分數（本機估算）：${b} → ${a}`,
      verify: "複測方式：合併部署後重跑健檢，或在本機跑 `node bin/autofix.mjs . --site-url <你的網址>`，應該顯示沒有可自動修的項目（冪等）。",
      notDone: "沒自動做的：標題/內容文案、分享圖、CSP——這些需要判斷，工具只給建議。",
    },
    en: {
      title: "Autofix: mechanical SEO / security items",
      intro: "This PR only adds missing tags and config files. No visible copy, titles or content were changed. Each item can be reverted on its own.",
      changed: "What changed", manual: "Needs human confirmation", none: "None",
      score: (b, a) => `Home page SEO score (local estimate): ${b} -> ${a}`,
      verify: "Verify: after deploy, re-run the audit, or locally run `node bin/autofix.mjs . --site-url <your-url>` — it should report nothing left to autofix (idempotent).",
      notDone: "Not automated: title/content copy, share image, CSP — those need judgement; the tool only suggests.",
    },
  }[L];
  const byId = new Map(AUTOFIX_CATALOG.map((c) => [c.id, c]));
  const lines = [`## ${t.title}`, "", t.intro, ""];
  if (scores) lines.push(t.score(scores.before, scores.after), "");
  lines.push(`### ${t.changed}`);
  for (const f of plan.fixes) {
    lines.push(`- \`${f.path}\` — ${byId.get(f.id)?.[L] || f.id}（${f.detail}）`);
  }
  lines.push("", `### ${t.manual}`);
  if (plan.manual.length) {
    for (const m of plan.manual) lines.push(`- \`${m.path}\` — ${m.note[L]}`);
  } else lines.push(`- ${t.none}`);
  lines.push("", t.verify, "", t.notDone, "");
  if (siteUrl) lines.push(siteUrl, "");
  return lines.join("\n");
}
