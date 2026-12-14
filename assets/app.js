import { analyze, gradeLabel } from "../src/audit-core.js";
import { RECOMMENDATIONS, CONTACT_EMAIL } from "./config.js";

const I18N = {
  en: {
    kicker: "FREE WEBSITE SEO CHECKER", h1: "What is your site missing?",
    lede: "Paste a URL. You get a 0–100 score, five dimension scores, and the fix list in the order that matters — every item with the evidence we found.",
    urlLabel: "Website URL", run: "Run audit", running: "Auditing…",
    hint: "Checks title, meta, canonical, robots, sitemap, headings, Open Graph, JSON-LD, alt text, internal links, speed signals and more. Nothing is stored.",
    copy: "Copy report", copied: "Copied ✓", fixPrompt: "Copy AI fix prompt", dims: "Dimension scores", fixFirst: "Fix first",
    allPass: "Nothing to fix in this check set. Keep publishing.",
    recTitle: "Tools that help with the gaps above",
    disclosure: "Affiliate disclosure: links below may earn us a commission at no extra cost to you. Scores are never adjusted for commission.",
    allChecks: "All checks", ctaTitle: "Want the full-site version?",
    ctaBody: "This page checks one URL. A deep audit crawls the whole site, compares competitors, and hands you a fix plan you can give to a developer. Tell us your site and we will reply with scope and price.",
    ctaBtn: "Request a deep audit", howTitle: "How the score works",
    howBody: "26 scored checks (+2 info-only) in five dimensions — crawlable & indexable 30, page structure & content 25, performance & mobile 20, structured data & trust 15, AI search & social readiness 10 — plus fatal-error hard caps (HTTP 4xx/5xx or noindex caps at 30, robots blocking Googlebot at 35, no HTTPS at 50; a WAF block — 401/403/429 — returns no score). Pass earns full points, warn half, fail zero. Anything we cannot verify on the fetch path is excluded and labelled, never silently scored. The same engine runs in the open-source CLI and agent skill on GitHub.",
    footer: "Open source (MIT). Scores are a diagnostic, not a ranking guarantee.",
    missTitle: "What site owners usually miss",
    missBody: "The same gaps show up again and again: a title written for the owner instead of the searcher, no meta description so Google invents one, sharing links with no preview image, a sitemap that was never submitted, headings chosen for font size instead of structure, and images with no alt text. None of these need a rebuild. Most take minutes once you can see them listed with evidence, which is exactly what the audit above does. Fix the top three items, re-run the check, and watch the score move before spending money on ads or a redesign.",
    fetching: "Fetching the page…", error: "Could not fetch that URL. Check it is public and try again.",
    proxyNote: "Fetched through a public CORS proxy (static hosting has no backend), so load time and redirect count could not be measured and were excluded from scoring.",
    apiNote: "Fetched directly by the audit backend.",
    unknownNote: (n) => `${n} check(s) could not be verified and were excluded from scoring.`,
  },
  zh: {
    kicker: "免費網站 SEO 檢測", h1: "你的網站還缺什麼？",
    lede: "貼上網址，馬上得到 0–100 總分、五個維度分數，還有依重要性排好的修復清單——每一項都附我們實際查到的證據。",
    urlLabel: "網站網址", run: "開始檢測", running: "檢測中…",
    hint: "檢查 title、meta、canonical、robots、sitemap、標題階層、Open Graph、JSON-LD、圖片 alt、內部連結、速度訊號等。不儲存任何資料。",
    copy: "複製報告", copied: "已複製 ✓", fixPrompt: "複製 AI 修復 prompt", dims: "各維度分數", fixFirst: "優先修復",
    allPass: "這組檢查沒有要修的，繼續發內容吧。",
    recTitle: "能補上上面缺口的工具",
    disclosure: "分潤揭露：以下連結可能讓我們取得佣金，你的價格不變。分數絕不因佣金調整。",
    allChecks: "全部檢查", ctaTitle: "想要全站深度版？",
    ctaBody: "這一頁只檢測單一網址。深度審查會爬完整個網站、對照競品，給你一份能直接交給工程師的修復計畫。把你的網站寄給我們，我們回覆範圍與報價。",
    ctaBtn: "申請深度審查", howTitle: "分數怎麼算",
    howBody: "26 項計分檢查（另 2 項僅供參考）分五個維度——可抓取與可索引 30、頁面結構與內容 25、效能與行動體驗 20、結構化資料與信任 15、AI 搜尋與社群就緒 10——另有致命錯誤封頂（HTTP 4xx/5xx 或 noindex 封頂 30、robots 擋 Googlebot 封頂 35、無 HTTPS 封頂 50；被 WAF 擋下——401/403/429——則不給分）。通過拿滿分、警告拿一半、失敗零分。抓取路徑無法驗證的項目會排除計分並標示，絕不偷偷給分。同一個引擎也跑在 GitHub 上的開源 CLI 與 agent skill。",
    footer: "開源（MIT）。分數是診斷，不是排名保證。",
    missTitle: "網站主最常漏掉的東西",
    missBody: "同樣的缺口一再出現：標題寫給自己看而不是寫給搜尋的人、沒有 meta description 讓 Google 自己亂湊、分享連結沒有預覽圖、sitemap 從沒提交過、標題階層照字體大小選而不是照結構、圖片沒有 alt。這些都不用重做網站，看得到清單和證據之後多半幾分鐘就修好——這正是上面檢測在做的事。先修前三項、再跑一次檢測，看分數動了再考慮花錢買廣告或改版。",
    fetching: "正在抓取頁面…", error: "抓不到這個網址，確認它是公開網站再試一次。",
    proxyNote: "經公開 CORS 代理抓取（靜態託管沒有後端），載入時間與重導向次數無法量測，已排除計分。",
    apiNote: "由審查後端直接抓取。",
    unknownNote: (n) => `${n} 項檢查無法驗證，已排除計分。`,
  },
};

let lang = (navigator.language || "en").toLowerCase().startsWith("zh") ? "zh" : "en";
let lastReport = null;
const $ = (id) => document.getElementById(id);

function applyLang() {
  document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (I18N[lang][key]) el.textContent = I18N[lang][key];
  });
  $("lang-toggle").textContent = lang === "zh" ? "EN" : "繁中";
  if (lastReport) render(lastReport);
}

$("lang-toggle").addEventListener("click", () => {
  lang = lang === "zh" ? "en" : "zh";
  applyLang();
});

// Backend endpoints in order: same origin (Cloudflare Pages deploy), then
// the project's public Pages backend (lets the GitHub Pages static copy run
// real audits too), then the CORS-proxy fallback below.
const API_ENDPOINTS = ["/api/audit", "https://seo-audit-skill.pages.dev/api/audit"];

async function auditViaApi(url) {
  let lastErr;
  for (const base of API_ENDPOINTS) {
    try {
      const resp = await fetch(`${base}?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(30000) });
      if (!resp.ok) throw new Error(`api ${resp.status}`);
      const data = await resp.json();
      if (data.error) throw new Error(data.error);
      return { report: data, viaProxy: false };
    } catch (err) { lastErr = err; }
  }
  throw lastErr || new Error("api unavailable");
}

// Static-hosting fallback: public CORS proxy. Returns page HTML + status;
// robots/sitemap are fetched the same way. Load time is NOT measured here
// (proxy latency is not the site's latency), so it stays unknown.
async function proxyFetch(url) {
  const resp = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(30000),
  });
  if (!resp.ok) throw new Error(`proxy ${resp.status}`);
  const data = await resp.json();
  return { html: data.contents || "", status: data.status?.http_code ?? null, finalUrl: data.status?.url || url };
}

async function auditViaProxy(url) {
  const page = await proxyFetch(url);
  if (!page.html) throw new Error("empty");
  const origin = new URL(page.finalUrl).origin;
  let robotsTxt = { found: false };
  let sitemap = { found: false };
  try {
    const r = await proxyFetch(`${origin}/robots.txt`);
    if (r.status === 200 && r.html && !/<html/i.test(r.html.slice(0, 200))) {
      robotsTxt = { found: true, text: r.html, hasSitemapRef: /^\s*sitemap\s*:/im.test(r.html) };
    }
  } catch { /* stays not found */ }
  try {
    const s = await proxyFetch(`${origin}/sitemap.xml`);
    if (s.status === 200 && /<(urlset|sitemapindex)[\s>]/i.test(s.html)) {
      sitemap = { found: true, url: `${origin}/sitemap.xml` };
    }
  } catch { /* stays not found */ }
  let llmsTxt = { found: false };
  try {
    const l = await proxyFetch(`${origin}/llms.txt`);
    if (l.status === 200 && l.html && !/<html/i.test(l.html.slice(0, 200))) {
      llmsTxt = { found: true, linkCount: (l.html.match(/https?:\/\//g) || []).length };
    }
  } catch { /* absent */ }
  const report = analyze(page.html, {
    url, finalUrl: page.finalUrl, status: page.status ?? undefined,
    robotsTxt, sitemap, llmsTxt, viaProxy: true,
  });
  return { report, viaProxy: true };
}

const icon = { pass: "✓", warn: "!", fail: "✗", unknown: "?" };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function render(report) {
  lastReport = report;
  $("result").hidden = false;
  $("score").textContent = report.score ?? "—";
  $("score").style.color = report.score === null ? "var(--warn)" : report.score >= 80 ? "var(--signal)" : report.score >= 55 ? "var(--warn)" : "var(--fail)";
  $("grade").textContent = report.blockedByWaf
    ? (lang === "zh" ? "被 WAF 擋下，無法評分" : "Blocked by WAF — no score")
    : `${report.grade} · ${gradeLabel(report.score, lang)} · ${report.stack}`;
  $("audited-url").textContent = report.finalUrl;
  const notes = [report.viaProxy ? I18N[lang].proxyNote : I18N[lang].apiNote];
  if (report.blockedByWaf) notes.push(lang === "zh"
    ? "這不代表網站 SEO 差——是抓取被擋。請改用本機 CLI：node bin/seo-audit.mjs <url>"
    : "This says nothing about the site's SEO — the fetch was blocked. Run the local CLI instead: node bin/seo-audit.mjs <url>");
  if (report.caps?.length) notes.push((lang === "zh" ? "致命錯誤封頂：" : "Hard caps: ") +
    report.caps.map((c) => `${c.reason} → max ${c.limit}`).join("; "));
  if (report.unknownCount) notes.push(I18N[lang].unknownNote(report.unknownCount));
  $("fetch-note").textContent = notes.join(" ");

  $("dimensions").innerHTML = report.dimensions.map((d) => `
    <div class="dim-row">
      <span class="dim-name">${esc(d[lang])}</span>
      <span class="dim-score">${d.score ?? "—"}</span>
      <div class="dim-bar"><div class="dim-fill" style="width:${d.score ?? 0}%"></div></div>
    </div>`).join("");

  $("all-pass").hidden = report.priorities.length > 0;
  $("priorities").innerHTML = report.priorities.map((c) => `
    <li>
      <span class="st-${c.status}">${icon[c.status]}</span>
      <span class="fix-head">${esc(c.title[lang])}</span>
      <span class="evidence"> — ${esc(c.evidence)}</span>
      <p class="fix-body">${esc(c.fix[lang])}</p>
    </li>`).join("");

  const gapIds = new Set(report.priorities.map((c) => c.id));
  const recs = RECOMMENDATIONS.filter((r) => r.url && r.triggers.some((t) => gapIds.has(t)));
  $("recommendations").hidden = recs.length === 0;
  $("rec-list").innerHTML = recs.map((r) => `
    <div class="rec-row">
      <a href="${esc(r.url)}" rel="sponsored nofollow noopener" target="_blank">${esc(r.name[lang])} →</a>
      <p>${esc(r.blurb[lang])}</p>
    </div>`).join("");

  let lastDim = "";
  $("checks").innerHTML = report.checks.map((c) => {
    const dim = report.dimensions.find((d) => d.id === c.dimension);
    const head = c.dimension !== lastDim ? `<p class="check-group">${esc(dim[lang])}</p>` : "";
    lastDim = c.dimension;
    return `${head}<div class="check-row">
      <span class="st-${c.status}">${icon[c.status]}</span>
      <span>${esc(c.title[lang])}</span>
      <span class="evidence">${esc(c.evidence)}</span>
    </div>`;
  }).join("");

  $("cta-mail").href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Deep SEO audit request")}&body=${encodeURIComponent(report.finalUrl + "\nScore: " + report.score + "/100\n")}`;
}

$("fixprompt-btn").addEventListener("click", async () => {
  if (!lastReport) return;
  const r = lastReport;
  const lines = [
    `Fix the SEO issues below on ${r.finalUrl} (stack: ${r.stack}). Work in order, show the diff for each, and do not change visible copy meaning.`,
    ...r.priorities.slice(0, 10).map((c, i) => `${i + 1}. ${c.title.en}: ${c.evidence}. ${c.fix.en}`),
  ];
  await navigator.clipboard.writeText(lines.join("\n"));
  $("fixprompt-btn").textContent = I18N[lang].copied;
  setTimeout(() => { $("fixprompt-btn").textContent = I18N[lang].fixPrompt; }, 2000);
});

$("copy-btn").addEventListener("click", async () => {
  if (!lastReport) return;
  const r = lastReport;
  const lines = [
    `SEO audit — ${r.finalUrl}`,
    `Score: ${r.score}/100 (${r.grade})`,
    ...r.dimensions.map((d) => `- ${d[lang]}: ${d.score ?? "—"}/100`),
    "",
    ...r.priorities.map((c, i) => `${i + 1}. ${icon[c.status]} ${c.title[lang]} — ${c.evidence}\n   ${c.fix[lang]}`),
  ];
  await navigator.clipboard.writeText(lines.join("\n"));
  $("copy-btn").textContent = I18N[lang].copied;
  setTimeout(() => { $("copy-btn").textContent = I18N[lang].copy; }, 2000);
});

$("audit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  let url = $("url-input").value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  const btn = $("run-btn");
  btn.disabled = true;
  btn.textContent = I18N[lang].running;
  $("status").textContent = I18N[lang].fetching;
  try {
    let outcome;
    try { outcome = await auditViaApi(url); }
    catch { outcome = await auditViaProxy(url); }
    $("status").textContent = "";
    render(outcome.report);
    $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch {
    $("status").textContent = I18N[lang].error;
  } finally {
    btn.disabled = false;
    btn.textContent = I18N[lang].run;
  }
});

applyLang();
const preset = new URLSearchParams(location.search).get("url");
if (preset) {
  $("url-input").value = preset;
  $("audit-form").requestSubmit();
}
