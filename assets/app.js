import { RECOMMENDATIONS, CONTACT_EMAIL } from "./config.js";
import { buildShareData } from "./share-text.js";
import { buildWorkOrder, buildJobOrder, AI_TOOLS, AI_TOOL_LABEL } from "./work-order.js";

// The audit engine (~220KB of modules) is only needed after the user
// runs an audit (rendering consequences, proxy fallback, autofix list),
// so it loads lazily on first intent instead of blocking first paint.
let engine = null;
let enginePromise = null;
function loadEngine() {
  enginePromise ??= Promise.all([
    import("../src/audit-core.js"),
    import("../src/health.js"),
    import("../src/consequences.js"),
    import("../src/autofix.js"),
  ]).then(([core, health, consequences, autofix]) => {
    engine = {
      analyze: core.analyze,
      gradeLabel: core.gradeLabel,
      enrichReport: health.enrichReport,
      mergeRenderedMetrics: health.mergeRenderedMetrics,
      consequenceFor: consequences.consequenceFor,
      AUTOFIX_CATALOG: autofix.AUTOFIX_CATALOG,
      MANUAL_ONLY: autofix.MANUAL_ONLY,
    };
    return engine;
  });
  return enginePromise;
}

const I18N = {
  en: {
    h1: "Website not showing on Google?\nPaste the URL, see what's blocking it.",
    lede: "Free, no sign-up. Find why search can't find you — every issue with evidence, copy the fix list to your AI.",
    urlLabel: "Website URL", run: "Run audit", running: "Auditing…",
    hint: "No scare tactics. URLs are not stored. Design score is a code estimate, not a render.",
    copy: "Copy report", copied: "Copied ✓", fixPrompt: "Copy for your AI to fix", dims: "Dimension scores", fixFirst: "Fix first",
    allPass: "Nothing to fix here.",
    recTitle: "Tools that help with the gaps above",
    disclosure: "Links below may earn us commission; you pay the same. Scores never change for it.",
    allChecks: "All checks", ctaTitle: "Want every page checked?",
    ctaBody: "Web sample: 20 pages. Local CLI crawls all: node bin/seo-audit.mjs <url> --crawl.",
    ctaBtn: "Free CLI on GitHub", howTitle: "How the score works",
    howBody: "Pass = full points, warning = half, fail = zero. Five parts, weighted as above. Fatal caps: noindex or HTTP 4xx/5xx → 30, Googlebot blocked → 35, no HTTPS → 50, empty shell page → 60. Unmeasurable items are excluded and labelled. 30 scored checks (+2 info-only). Strict bar: 85+ is good, 95+ is excellent — a checklist-complete page no longer scores 100.",
    footer: "Open source (MIT). Diagnostic only, no ranking guarantee.",
    footerSecurity: "HTTPS everywhere · URLs you check are not stored ·", footerPrivacy: "Privacy",
    missTitle: "Usually missed",
    missBody: "Title written for the owner, no search summary (meta description), share links with no image, sitemap never given to Google, images with no alt text. Most take minutes to fix.",
    sampleTitle: "Example result", sampleLocked: "Share to see", sampleLockedSub: "Free, no sign-up",
    sampleFix1: "No search summary (meta description): Google makes one up, visitors may not click.",
    sampleFix2: "No main heading (H1): visitors and Google cannot tell what the page is about.",
    sampleNote: "Real check of example.com: 10 P0 items, the two most urgent shown.",
    sampleBtn: "Full example report",
    subjectsTitle: "AI readiness + lead check + Taiwan check", taiwanSubject: "Taiwan local check",
    aiToolLabel: "Fix list for which AI:", fixPromptFor: (t) => `Copy for ${t} to fix`,
    trendTitle: "Score history (this device only)",
    trendNote: "Stored only in this browser (localStorage), never uploaded. Clear it any time.",
    trendOnce: "First check of this URL on this device — check again after fixing and the trend line appears here.",
    trendClear: "Clear history for this URL", trendSeo: "SEO", trendDesign: "Design", trendSecurity: "Security", layoutTitle: "Where issues live (schematic)",
    aiSubject: "AI readiness", leadSubject: "Lead check (lost orders)",
    sampleDemoFold: "What the report looks like (tap to open)",
    sampleDemoBody: "Real check of example.com: SEO 48, design 75, security 70. A fix-first list of 10 P0 items, each with evidence; one tap copies the work order to your AI, then retest to see what got fixed. That is what you get — all free, no sign-up.",
    toolGenName: "Fix-file generator", toolGenDesc: "Enter a site URL, get sitemap.xml, robots.txt and llms.txt to copy or download. Only URLs you supply — no invented pages.", toolGenBtn: "Generate",
    genDone: (n, skipped) => `${n} URL(s) included${skipped ? `, ${skipped} skipped (other domain or invalid)` : ""}. Put these files at your site root.`,
    genCopy: "Copy", genDownload: "Download",
    aiPreviewTitle: "One tap to your AI, like this", aiPreviewFold: "See the copied example (tap to open)", chartsFold: "Score charts (tap to open)", dimsFold: "Dimension scores (tap to open)",
    aiPreviewBody: "After the check, copy the fix list to your AI. It works down the list and reports back by job id.",
    flow1: "Paste a URL", flow1Sub: "Any public page",
    flow2: "We check it", flow2Sub: "SEO, design, site type",
    flow3: "Fix these three first", flow3Sub: "P0/P1/P2, with evidence",
    flow4: "Copy the fix spec", flow4Sub: "Paste it to your AI to fix",
    chartDesign: "Design", chartTraffic: "Visitor readiness",
    chartPlan: "Fix plan by urgency", chartItems: "items",
    verdictTitle: "Verdict", importTitle: "Deep render (390px / 1440px)",
    importNote: "Run node bin/design-deep.mjs <url> locally, import metrics.json to merge real measurements.",
    importBtn: "Import metrics.json", importOk: "Rendered measurements merged ✓",
    importErr: "That file is not a design-deep metrics.json.",
    top3Title: "Fix these three first",
    planTitle: "Everything to fix",
    designTitle: "Design signals",
    styleToggle: "Style check (separate, never scored)",
    moneyTitle: "Ways to earn", trafficTitle: "Can it handle visitors?", growthTitle: "Growth checklist (manual work)",
    trafficNote: "No GA/Search Console access, so no traffic guesses. Only: can it receive and measure visitors?",
    effort: (h) => `~${h}h`, verifyLabel: "Verify", placementLabel: "Placement", warningLabel: "Watch out",
    gatePass: "Ready to earn. Place ads/links carefully.",
    gateFail: "Not yet — fix the basics first.",
    siteTypeLabel: "Site type", designScoreLabel: "Design score",
    designStaticNote: "Static estimate from HTML/CSS; page not rendered.",
    designRenderedNote: "Real rendered measurements (390px + 1440px) + static signals.",
    fetching: "Fetching the page…", error: "Could not fetch that URL. Check it is public and try again.",
    proxyNote: "Fetched through a public CORS proxy (static hosting has no backend), so load time and redirect count could not be measured and were excluded from scoring.",
    apiNote: "Fetched directly by the audit backend.",
    unknownNote: (n) => `${n} check(s) could not be verified and were excluded from scoring.`,
    stepFetch: "Fetching the page", stepCheck: "Running the checks", stepPlan: "Sorting what to fix first",
    autofixTitle: "Autofix (open a fix PR)",
    autofixBody: "Mechanical items only: missing tags and config files. Copy and titles are never rewritten. The web page cannot change your repo — run the CLI in your repo, preview the diff, then confirm to open a PR.",
    autofixCan: "Can auto-fix", autofixCant: "Needs your judgement",
    autofixCmd: "Copy CLI command", autofixPack: "Download fix pack",
    shareLink: "Copy result link", downloadMd: "Report (Markdown)", downloadJson: "Data (JSON)",
    feedback: "Feedback",
    dimCrawl: "Crawlable & indexable", dimStructure: "Page structure & content",
    dimPerf: "Performance & mobile", dimTrust: "Structured data & trust", dimAi: "AI search & social readiness",
    dimWeight: (w) => `${w}% of the total`, dimLost: (x) => `losing ${x} pts`,
    pieCenter: "points total",
    perfNote: "Performance = fetch time, HTML size, mixed content, viewport. No LCP/CLS — use PageSpeed Insights for those.",
    moneyDisclosure: "No affiliate links of ours here. Ideas come from your page, with reasons. Scores never change for commission.",
    compareLine: (prev, now, date) => `Last time (${date}): ${prev} → this time: ${now}`,
    notFoundNote: "This URL returned 404 (page not found), so the score is capped at 30. Check the address, or audit a page that exists.",
    errInvalid: "That does not look like a valid URL. Check for typos and try again, e.g. example.com.",
    errBlocked: "That address cannot be audited here (local, private or non-web addresses are blocked for safety). Paste a public website URL.",
    errTimeout: "The site took too long to respond (over 12 seconds), so the audit stopped. Try again, or check whether the site is up.",
    errNotHtml: "That link points to a file (PDF, image or download), not a web page. Paste the address of a web page instead.",
    errRate: "Too many audits from this address. Wait a minute and try again.",
    errUnreachable: "Could not reach that site — the address may be wrong or the site may be down. Check it opens in your browser, then try again.",
    modeSingle: "Single page", modeCrawl: "Whole-site sample (20 pages)", modePk: "Two-site PK",
    intentAuto: "Auto-detect", intentPublic: "Public site", intentPrivate: "Internal / private",
    catSite: "Website check", catRepo: "Repo check", catTools: "Small tools", catGuide: "Guides",
    pkHint: "Two sites, side by side: who wins where, what to fix to catch up.",
    repoLede: "Paste a GitHub repo. README, license, CI/tests, fix list.",
    repoHint: "Deep check (file tree, secret filenames, README links) unlocks by sharing.",
    toolCopyName: "AI-flavoured copy check",
    toolCopyDesc: "Marks buzzwords, slogans and long sentences, with fixes. In your browser only; does not judge the author.",
    copyClean: "No marks. Plain and direct.",
    copyLevel: (n, level) => `${n} mark(s) — flavour level: ${level}. This counts writing patterns only; it is not a judgement of who wrote it.`,
    copyLevels: { clean: "clean", light: "light", medium: "medium", heavy: "heavy" },
    toolXName: "X post signal check",
    toolXDesc: "Paste a draft; checks signals X's published weights reward. In your browser only. Signal check, not an X score; predicts no reach.",
    toolXMedia: "This post will include a photo or video",
    toolXSimName: "Weight simulator", toolXSimFold: "Weight simulator (tap to open)",
    xPassedFold: (n) => `${n} signal(s) already present (tap to see)`,
    toolXSimDesc: "Per 1,000 people who see it, how many do each action? Your estimates, official weights. A simulation, not X's real score.",
    toolXSource: "Weights: X's official xai-org/x-algorithm repo, synced 2026-12-17. Weights multiply predicted probability, not counts, and can change server-side.",
    toolXSourceLink: "Official source",
    xComplete: (p, n) => `Signals present: ${p} of ${n}. This checks draft signals only — not an X score, no reach prediction.`,
    xAct: { copyLink: "Copy link", quote: "Quote", reply: "Reply", dm: "DM share", follow: "Follow author", retweet: "Repost", favorite: "Like", openLink: "Open link" },
    xSimTotal: (t) => `Simulated total contribution: ${t} (your estimates x official weights, per 1,000 viewers). Not X's real score.`,
    toolShareName: "Share preview", toolShareDesc: "See the LINE / Facebook / X share card, and what to fix.",
    toolBadgeName: "Health badge", toolBadgeDesc: "Embeddable score badge from your last check (dated, static).",
    toolBadgeBtn: "Make badge from last check", toolRun: "Check",
    devZone: "For developers",
    toolDevName: "MCP, GitHub Actions",
    toolDevDesc: "GitHub Action gate for CI, MCP server and weekly re-check with auto-issue. All in the repo.",
    toolEmbedName: "Embed the checker on your site",
    toolEmbedDesc: "For freelancers and agencies: paste two lines, visitors check their own site and see your page first. Free, no sign-up, no tracking script.",
    unlockAfterBasic: "Run the basic check first; deep check unlocks by sharing after.",
    chartSecurity: "Security", securityTitle: "Security check (public info only)",
    securityBoundary: "Public responses only (headers, HTML, sensitive-path existence). Not a penetration test; clean here ≠ no holes.",
    crawlWorstTitle: "Lowest-scoring pages in the sample", crawlIssuesTitle: "Most common issues",
    crawlPlanTitle: "Whole-site fix plan (deduped)", crawlPagesTitle: "Sampled pages",
    crawlAvg: (avg, audited, total) => `Average of ${audited} sampled pages (of ${total} discovered)`,
    affectedPages: (n) => `affects ${n} page(s)`,
    errCrawl: "Whole-site sampling needs the audit backend, which did not respond. Try again, or run the local CLI with --crawl.",
    unlockTitle: "Share the link to unlock the security check and 20-page sample, free",
    unlockBody: "Tap share or copy the link. No sign-up; stays available on this device.",
    unlockShare: "Share and unlock", unlocked: "Deep check unlocked ✓",
    securityLocked: "Share to unlock the security check.",
    shareText: "Free website health check — paste a URL, see what to fix first.",
    scoreSeo: "SEO", scoreDesign: "Design", scoreSecurity: "Security",
    scoreSeoAvg: "SEO (average)", scoreDesignAvg: "Design (average)",
    lockedShort: "Share to see",
    resultModeSingle: "Single-page check",
    resultModeCrawl: "Whole-site sample (20 pages)",
    scopeTitle: "Scope and limits",
    scopeTagsSingle: "Single page · passive security check · design is a static estimate",
    scopeTagsCrawl: (n, total) => `Sampled ${n} of ${total} pages · passive security check · design is a static estimate`,
    p0Title: "Fix list",
    p0None: "Nothing to fix. See below.",
    retest: "Re-test",
    tabP0: "P0 most urgent", tabP1: "P1 suggested", tabP2: "P2 later",
    techEvidence: "Technical evidence",
    securityShort: "Public responses only. Not a penetration test.",
    deepCtaTitle: "Check the whole site?",
    deepCtaBody: "Share to unlock: 20-page sample + security check. No sign-up.",
    deepCtaBtn: "Share and unlock",
    worstNote: "All sampled pages scored high; these are just the lowest.",
    matrixTitle: "Which fix pays off first (chart)",
    matrixNote: "One dot = one job. Up = more impact, right = more hours (est.). Top-left first.",
    quadFirst: "Do first", quadPlan: "Schedule", quadLater: "When free", quadLast: "Last",
    axisEffort: "Effort (estimated hours) →", axisImpact: "Impact ↑",
    templateTitle: "Template groups",
    siteAnalysisTitle: "Whole-site findings",
    siteTypeChecksTitle: "Site-type checks",
    templatePages: (n) => `${n} pages, one fix repairs all`,
    printBtn: "Print / PDF", printTitle: "Website health report",
    printMeta: (url, date) => `${url} · ${date} · Free check: audit.taicalc.com`,
    diffTitle: (date) => `Compared with last time (${date}) — stored only on this device`,
    diffFixed: "Fixed since last time", diffNew: "New issues", diffStill: "Still open",
    diffNone: "none",
    retestBlockTitle: "After fixing, come back and retest",
    retestBlockBody: "Once the fix list or autofix PR is merged and deployed, open the retest link: this browser shows the before/after diff — score movement, how many got fixed, what still needs a human. Before deploy a retest still shows the old site; that is expected.",
    retestLinkBtn: "Copy retest link",
    retestTail: (url) => `After fixing and deploying, retest to prove it: open ${url} (same browser shows the before/after diff), or run: node bin/autofix.mjs . --site-url <site-url> --retest. Report the score movement and anything still open.`,
    ifNotFixed: "If not fixed",
    copyJob: "Copy this job for your AI",
    copyTier: (tier, n) => `Copy ${tier} segment (${n}) for your AI`,
    errorNextLabel: "What to do next", errorContact: "Still stuck? Email us:",
    errorTech: "Technical detail",
    errTitle: "This check could not run",
    errInvalidNext: ["Check the address for typos, e.g. example.com", "Paste the full page address from your browser"],
    errBlockedNext: ["Paste a public website address (not localhost or an internal IP)", "If this is your staging site, run the local CLI instead: node bin/seo-audit.mjs <url>"],
    errTimeoutNext: ["Wait a moment and try again", "Check the site opens in your browser", "Still slow? Run the local CLI: node bin/seo-audit.mjs <url>"],
    errNotHtmlNext: ["Paste the address of a web page, not a PDF/image/download link"],
    errRateNext: ["Wait about a minute, then try again"],
    errUnreachableNext: ["Check the address opens in your browser", "If the site is up but we cannot reach it, run the local CLI or agent skill from GitHub"],
    errCrawlNext: ["Try again in a moment", "Or run the local CLI with --crawl for a full crawl"],
    errGenericNext: ["Try again in a moment", "Check the address opens in your browser", "Or run the local CLI / agent skill from GitHub"],
    guideTitle: "Guides (Traditional Chinese)",
    guideSeo: "SEO checklist: title, sitemap, share image",
    guideSeoSub: "The items search engines check first, what each one is, how to check and fix it.",
    guideGeo: "SEO, AEO, GEO in plain words", guideGeoSub: "Three acronyms, one job — with Google official positions, no fear-selling.", guideSec: "Security headers, in plain words",
    guideSecSub: "HSTS, CSP, X-Frame-Options: what they stop, how to check, how to add them.",
    guideHealth: "How a website health check works", guideHealthSub: "What it checks, how to read scores, how to prove fixes worked.",
    guideMistakes: "Common SEO mistakes that cost you", guideMistakesSub: "Keyword stuffing, bought links, fake schema: 8 ways to hurt yourself.",
    guideHack: "Website security check: hacked, now what", guideHackSub: "First steps, exposed files, backups and updates.",
    faqTitle: "Common questions",
    faq1q: "What does this check?",
    faq1a: "Paste a URL and it scores SEO, design and security out of 100, then lists what to fix first (P0/P1/P2) with the evidence it found on your page.",
    faq2q: "Do I need to sign up? Is my URL stored?",
    faq2a: "No sign-up. URLs are not stored; the report is made on the spot. The deep check (20-page sample plus security) unlocks by sharing the link.",
    faq3q: "How is the score worked out?",
    faq3a: "Rules, not AI opinion: pass = full points, warning = half, fail = zero, weighted across five parts. 85+ is good, 95+ is excellent. The design score on the web is a code estimate, not a render.",
    faq4q: "Can it fix my site for me?",
    faq4a: "Mechanical items (missing tags, robots.txt, sitemap, security headers) can be fixed by the free CLI, which opens a pull request you review first. Wording and content stay your call.",
    errRepoNotFound: "That repository was not found — it may not exist or may be private.",
    errRepoNotFoundNext: ["Check the owner/repo spelling", "Private repos cannot be checked here; run the CLI with your own GITHUB_TOKEN"],
    errRepoRate: "GitHub's free API quota is used up for now (60 requests/hour without sign-in).",
    errRepoRateNext: ["Wait a while and try again", "Or run the CLI with your own GITHUB_TOKEN for a higher limit"],
    errRepoInvalid: "Enter owner/repo or a github.com address.",
    errRepoInvalidNext: ["Example: facebook/react", "Or paste the full github.com address"],
  },
  zh: {
    h1: "網站搜不到？\n貼網址看卡在哪",
    lede: "免費免註冊。查出搜尋不到、客人進不來的原因，每件附證據，施工單複製給 AI 修。",
    urlLabel: "網站網址", run: "立即健檢", running: "檢測中…",
    hint: "不嚇人、不賣課。網址不儲存；設計分是程式估計，非實測。",
    copy: "複製報告", copied: "已複製 ✓", fixPrompt: "複製給 AI 照著修", dims: "各維度分數", fixFirst: "優先修復",
    allPass: "這組沒要修的。",
    recTitle: "能補上上面缺口的工具",
    disclosure: "下面連結可能讓我們拿到佣金，你付的錢不變。分數不因佣金改變。",
    allChecks: "全部檢查", ctaTitle: "想每一頁都檢測？",
    ctaBody: "網頁版抽樣 20 頁。本機 CLI 爬全部：node bin/seo-audit.mjs <網址> --crawl。",
    ctaBtn: "GitHub 免費 CLI", howTitle: "分數怎麼算",
    howBody: "通過滿分、警告半分、不通過零分。五面向依上圖佔比加權。致命封頂：noindex 或 HTTP 4xx/5xx 上限 30、擋 Googlebot 35、沒 HTTPS 50、空殼頁 60。量不到的不計分，會標示。共 30 項計分（另 2 項參考）。標準從嚴：85 分以上算好、95 以上才優秀，照清單做滿也不再自動一百分。",
    footer: "開源（MIT）。診斷而已，不保證排名。",
    footerSecurity: "全站 HTTPS 加密連線・不儲存你輸入的網址・", footerPrivacy: "隱私說明",
    missTitle: "最常漏的",
    missBody: "標題寫給自己看、搜尋摘要（meta description）沒寫、分享沒預覽圖、網站地圖（sitemap）沒交給 Google、圖片沒說明文字（alt）。多半幾分鐘修好。",
    sampleTitle: "範例結果", sampleLocked: "分享即看", sampleLockedSub: "免費・免登入",
    sampleFix1: "缺搜尋摘要（meta description）：Google 會自己亂湊說明，客人可能不點。",
    sampleFix2: "沒有大標題（H1）：客人與 Google 都看不出這頁在講什麼。",
    sampleNote: "example.com 的真實檢測，共 10 件 P0，先秀最急兩件。",
    sampleBtn: "完整範例報告",
    subjectsTitle: "AI 就緒度＋漏單檢查＋台灣在地檢查", taiwanSubject: "台灣在地檢查",
    aiToolLabel: "施工單給哪個 AI：", fixPromptFor: (t) => `複製給 ${t} 照著修`,
    trendTitle: "歷史趨勢（只存在這台裝置）",
    trendNote: "只存在這台裝置的瀏覽器（localStorage），不上傳。隨時可清除。",
    trendOnce: "這台裝置第一次測這個網址——修完再測一次，趨勢線就會出現在這裡。",
    trendClear: "清除這個網址的歷史", trendSeo: "SEO", trendDesign: "設計", trendSecurity: "安全", layoutTitle: "問題在哪個區塊（示意圖）",
    aiSubject: "AI 就緒度", leadSubject: "漏單檢查",
    sampleDemoFold: "示範報告長這樣（點開）",
    sampleDemoBody: "example.com 真實檢測：SEO 48、設計 75、安全 70。先修清單 10 件 P0，每件附證據；施工單一鍵複製給 AI，修完回來複測看修好幾件。這就是你測完拿到的東西，全部免費、不用註冊。",
    toolGenName: "修復檔案產生器", toolGenDesc: "輸入網址，產生 sitemap.xml、robots.txt、llms.txt，可複製下載。只放你給的網址，不捏造頁面。", toolGenBtn: "產生檔案",
    genDone: (n, skipped) => `共 ${n} 個網址${skipped ? `，跳過 ${skipped} 個（別的網域或格式錯誤）` : ""}。把檔案放到網站根目錄。`,
    genCopy: "複製", genDownload: "下載",
    aiPreviewTitle: "一鍵給 AI 改碼，長這樣", aiPreviewFold: "看複製出來的範例（點開）", chartsFold: "分數圖表（點開看）", dimsFold: "各維度分數（點開看）",
    aiPreviewBody: "測完複製施工單給你的 AI，它照清單逐件修、回報編號。",
    flow1: "貼上網址", flow1Sub: "任何公開頁面",
    flow2: "我們檢查", flow2Sub: "SEO、設計、站型",
    flow3: "先改這三件", flow3Sub: "P0/P1/P2，附證據",
    flow4: "複製改碼規格", flow4Sub: "貼給你的 AI 照著修",
    chartDesign: "設計", chartTraffic: "接客能力",
    chartPlan: "施工單分佈（依急迫）", chartItems: "件",
    verdictTitle: "結論", importTitle: "深度渲染（390px / 1440px）",
    importNote: "本機跑 node bin/design-deep.mjs <網址>，匯入 metrics.json 合併實測。",
    importBtn: "匯入 metrics.json", importOk: "已合併渲染量測 ✓",
    importErr: "這個檔案不是 design-deep 的 metrics.json。",
    top3Title: "先改這三件",
    planTitle: "全部要修的",
    designTitle: "設計檢查",
    styleToggle: "風格檢核（分開看，不計分）",
    moneyTitle: "怎麼賺錢", trafficTitle: "客人來了接得住嗎", growthTitle: "成長清單（要自己做的事）",
    trafficNote: "沒授權 GA／Search Console，不猜流量。只查接不接得住、量不量得到。",
    effort: (h) => `約 ${h} 小時`, verifyLabel: "改完怎麼驗", placementLabel: "放哪裡", warningLabel: "注意",
    gatePass: "可以賺錢了。廣告位置小心放。",
    gateFail: "先補好下面幾件，再賺錢。",
    siteTypeLabel: "站型", designScoreLabel: "設計分數",
    designStaticNote: "讀 HTML/CSS 的靜態估計，沒真的渲染。",
    designRenderedNote: "含 390px／1440px 真實渲染量測＋靜態訊號。",
    fetching: "正在抓取頁面…", error: "抓不到這個網址，確認它是公開網站再試一次。",
    proxyNote: "經公開 CORS 代理抓取（靜態託管沒有後端），載入時間與重導向次數無法量測，已排除計分。",
    apiNote: "由審查後端直接抓取。",
    unknownNote: (n) => `${n} 項檢查無法驗證，已排除計分。`,
    stepFetch: "抓取頁面", stepCheck: "逐項檢查", stepPlan: "整理先改哪幾件",
    autofixTitle: "自動修復（開修復 PR）",
    autofixBody: "只修機械項目：缺的標籤和設定檔。文案和標題不自動改。網頁不能直接改你的 repo——在你的 repo 跑 CLI，先看 diff，確認才開 PR。",
    autofixCan: "能自動修", autofixCant: "要你判斷",
    autofixCmd: "複製 CLI 指令", autofixPack: "下載修復包",
    shareLink: "複製結果連結", downloadMd: "報告（Markdown）", downloadJson: "資料（JSON）",
    feedback: "意見回饋",
    dimCrawl: "可抓取與可索引", dimStructure: "頁面結構與內容",
    dimPerf: "效能與行動體驗", dimTrust: "結構化資料與信任", dimAi: "AI 搜尋與社群就緒",
    dimWeight: (w) => `佔總分 ${w}%`, dimLost: (x) => `少拿 ${x} 分`,
    pieCenter: "總分",
    perfNote: "效能看抓取時間、頁面大小、混用 http、手機設定。不量真人速度（LCP、CLS），那看 PageSpeed Insights。",
    moneyDisclosure: "本報告無我們的推廣連結。建議看你的頁面給，附理由。分數不因佣金改變。",
    compareLine: (prev, now, date) => `上次（${date}）：${prev} 分 → 這次：${now} 分`,
    notFoundNote: "這個網址回 404（找不到頁面），所以分數封頂 30。確認網址有沒有打錯，或改檢測一個存在的頁面。",
    errInvalid: "這看起來不像正確的網址，檢查一下有沒有打錯再試，例如 example.com。",
    errBlocked: "這個位址不能在這裡檢測（本機、內網或非網頁位址為了安全會擋下）。請貼公開網站的網址。",
    errTimeout: "網站回應太久（超過 12 秒），檢測先停了。稍後再試，或確認網站是不是掛了。",
    errNotHtml: "這個連結是檔案（PDF、圖片或下載檔），不是網頁。請改貼網頁的網址。",
    errRate: "這個位址檢測太頻繁了，等一分鐘再試。",
    errUnreachable: "連不到這個網站——網址可能打錯，或網站目前掛了。先確認瀏覽器打得開，再試一次。",
    modeSingle: "單頁檢測", modeCrawl: "全站抽樣（20 頁）", modePk: "雙站 PK",
    intentAuto: "自動判斷", intentPublic: "公開站", intentPrivate: "內部／隱私頁",
    catSite: "網站健檢", catRepo: "倉庫健檢", catTools: "小工具", catGuide: "指南",
    pkHint: "兩站並排比：誰贏在哪、先補哪件追上。",
    repoLede: "貼 GitHub 倉庫。看 README、授權、自動測試（CI），附施工單。",
    repoHint: "深度檢測（檔案樹、疑似密鑰檔名、README 連結）分享解鎖。",
    toolCopyName: "AI 味文案檢查",
    toolCopyDesc: "標空話、口號、長句，附改法。瀏覽器內算，文字不送出。不判斷作者。",
    copyClean: "沒有標記，直接白話。",
    copyLevel: (n, level) => `共 ${n} 處標記，AI 味濃度：${level}。這只算寫法標記數，不是判斷作者是誰。`,
    copyLevels: { clean: "乾淨", light: "輕", medium: "中", heavy: "重" },
    toolXName: "X 貼文訊號檢查",
    toolXDesc: "貼草稿，逐項看 X 官方權重獎勵的訊號齊不齊。瀏覽器內算，草稿不送出。不是 X 分數，不預測觸及。",
    toolXMedia: "這篇會附圖片或影片",
    toolXSimName: "權重試算", toolXSimFold: "權重試算（點開試算）",
    xPassedFold: (n) => `已有的 ${n} 項訊號（點開看）`,
    toolXSimDesc: "每 1,000 個看到的人，預估幾人做各動作？機率你自己估，權重用官方的。這是模擬，不是 X 的實際分數。",
    toolXSource: "權重出處：X 官方 xai-org/x-algorithm 倉庫，同步日 2026-12-17。權重乘的是預測機率、不是互動次數，伺服器端隨時可改。",
    toolXSourceLink: "官方出處",
    xComplete: (p, n) => `訊號齊全度：${p} / ${n} 項。這只查草稿訊號，不是 X 分數，不預測觸及。`,
    xAct: { copyLink: "複製連結", quote: "引用", reply: "回覆", dm: "私訊分享", follow: "追蹤作者", retweet: "轉推", favorite: "讚", openLink: "點開連結" },
    xSimTotal: (t) => `模擬總貢獻：${t}（你的預估 × 官方權重，每 1,000 個看到的人）。不是 X 的實際分數。`,
    toolShareName: "分享預覽", toolShareDesc: "看 LINE／Facebook／X 預覽卡和要修什麼。",
    toolBadgeName: "健檢徽章", toolBadgeDesc: "可嵌入的分數徽章（標日期、靜態）。",
    toolBadgeBtn: "用上次檢測做徽章", toolRun: "檢查",
    devZone: "給開發者",
    toolDevName: "MCP、GitHub Actions",
    toolDevDesc: "GitHub Action 守門、MCP、每週 CI 重測自動開 issue。都在倉庫裡。",
    toolEmbedName: "把健檢框貼到你的網站",
    toolEmbedDesc: "給接案者：貼兩行，訪客在你網站上測自己的站，先看到你。免費免註冊，沒有追蹤程式。",
    unlockAfterBasic: "先做基本檢測，深度檢測之後分享解鎖。",
    chartSecurity: "安全", securityTitle: "安全檢查（只看公開資訊）",
    securityBoundary: "只看公開回應（標頭、內容、敏感檔案在不在）。不是滲透測試；沒查出 ≠ 沒漏洞。",
    crawlWorstTitle: "抽樣中相對最低的頁面", crawlIssuesTitle: "最常見的問題",
    crawlPlanTitle: "全站施工單（合併去重）", crawlPagesTitle: "抽樣頁面清單",
    crawlAvg: (avg, audited, total) => `${audited} 頁抽樣平均（共發現 ${total} 頁）`,
    affectedPages: (n) => `影響 ${n} 頁`,
    errCrawl: "全站抽樣需要檢測後端，後端沒有回應。稍後再試，或用本機 CLI 的 --crawl。",
    unlockTitle: "分享連結，免費解鎖安全檢查與 20 頁抽樣",
    unlockBody: "按分享或複製連結就好。不用登入，這台裝置之後一直可用。",
    unlockShare: "分享並解鎖", unlocked: "深度檢測已解鎖 ✓",
    securityLocked: "分享解鎖安全檢查。",
    shareText: "免費網站健檢：貼網址，看先改哪裡。",
    scoreSeo: "SEO", scoreDesign: "設計", scoreSecurity: "安全",
    scoreSeoAvg: "SEO（平均）", scoreDesignAvg: "設計（平均）",
    lockedShort: "分享即看",
    resultModeSingle: "單頁檢測",
    resultModeCrawl: "全站抽樣（20 頁）",
    scopeTitle: "檢測範圍與限制",
    scopeTagsSingle: "單頁檢測・被動安全檢查・設計為靜態估計",
    scopeTagsCrawl: (n, total) => `抽樣 ${n}/${total} 頁・被動安全檢查・設計為靜態估計`,
    p0Title: "先修清單",
    p0None: "沒有要修的，先看下面。",
    retest: "重測",
    tabP0: "P0 最急", tabP1: "P1 建議", tabP2: "P2 次要",
    techEvidence: "技術證據",
    securityShort: "只看公開回應。不是滲透測試。",
    deepCtaTitle: "看全站？",
    deepCtaBody: "分享解鎖：抽樣 20 頁＋安全檢查。不登入。",
    deepCtaBtn: "分享解鎖",
    worstNote: "抽樣分數都高，這幾頁只是相對最低。",
    matrixTitle: "先修哪個最划算（圖）",
    matrixNote: "一點一件。越上影響越大，越右工時越久（估計）。左上先做。",
    quadFirst: "先做", quadPlan: "排時間做", quadLater: "有空再做", quadLast: "最後再說",
    axisEffort: "工時（估計小時）→", axisImpact: "影響 ↑",
    templateTitle: "同版型分組",
    siteAnalysisTitle: "全站發現",
    siteTypeChecksTitle: "站型專屬檢查",
    templatePages: (n) => `${n} 頁共用，改一處修好`,
    printBtn: "列印 / PDF", printTitle: "網站健檢報告",
    printMeta: (url, date) => `${url} · ${date} · 免費健檢：audit.taicalc.com`,
    diffTitle: (date) => `和上次比較（${date}）— 只存在這台裝置`,
    diffFixed: "已修好", diffNew: "新出現", diffStill: "仍存在",
    diffNone: "無",
    retestBlockTitle: "修完回來複測（看修好幾件）",
    retestBlockBody: "照施工單或自動修復 PR 修完、部署上線後，開複測連結重測一次：同一台裝置會直接顯示修前/修後對照——分數變化、修好幾件、剩幾件要人工。部署前複測看到的還是舊站，屬正常。",
    retestLinkBtn: "複製複測連結",
    retestTail: (url) => `修完並部署後，複測證明修好：開 ${url}（同一台裝置顯示修前/修後對照），或跑 node bin/autofix.mjs . --site-url <網站網址> --retest。回報分數變化與仍存在的項目。`,
    ifNotFixed: "不修會怎樣",
    copyJob: "複製這段給 AI",
    copyTier: (tier, n) => `複製 ${tier} 段（${n} 件）給 AI`,
    errorNextLabel: "下一步怎麼辦", errorContact: "還是不行？寫信給我們：",
    errorTech: "技術細節",
    errTitle: "這次檢測沒跑成",
    errInvalidNext: ["檢查網址有沒有打錯，例如 example.com", "直接從瀏覽器複製完整網頁位址貼上"],
    errBlockedNext: ["請貼公開網站的網址（不是 localhost 或內網 IP）", "如果是你的測試站，改用本機 CLI：node bin/seo-audit.mjs <網址>"],
    errTimeoutNext: ["等一下再試一次", "確認網站用瀏覽器打得開", "還是很慢就改用本機 CLI：node bin/seo-audit.mjs <網址>"],
    errNotHtmlNext: ["請改貼網頁的網址，不要貼 PDF／圖片／下載檔連結"],
    errRateNext: ["等約一分鐘再試"],
    errUnreachableNext: ["確認網址用瀏覽器打得開", "網站正常但我們連不到時，改用 GitHub 上的本機 CLI 或 agent skill"],
    errCrawlNext: ["等一下再試一次", "或用本機 CLI 的 --crawl 爬全站"],
    errGenericNext: ["等一下再試一次", "確認網址用瀏覽器打得開", "或改用 GitHub 上的本機 CLI／agent skill"],
    guideTitle: "指南",
    guideSeo: "Google 沒收錄？SEO 檢查清單",
    guideSeoSub: "搜尋引擎先看的幾項，每項講是什麼、怎麼查、怎麼修。",
    guideGeo: "ChatGPT 找不到你？SEO/AEO/GEO", guideGeoSub: "三個縮寫一件事，附 Google 官方說法，不賣焦慮。", guideSec: "瀏覽器說不安全？安全標頭",
    guideSecSub: "HSTS、CSP、X-Frame-Options 各擋什麼、怎麼查、怎麼加。",
    guideHealth: "網站搜尋不到怎麼辦？先查卡點", guideHealthSub: "健檢查什麼、分數怎麼看、修完怎麼證明變好。",
    guideMistakes: "網站排名一直掉？做了反而扣分", guideMistakesSub: "關鍵字堆砌、買連結、假標記，好心做壞事的 8 件。",
    guideHack: "網站被駭了嗎？先查這幾件", guideHackSub: "止血順序、敏感檔案外露、備份與更新。",
    faqTitle: "常見問題",
    faq1q: "這工具檢測什麼？",
    faq1a: "貼上網址，給 SEO、設計、安全三科分數（各 100 分），再依 P0／P1／P2 排好先修哪件，每件附在你的頁面上實際抓到的證據。",
    faq2q: "要註冊嗎？網址會被存下來嗎？",
    faq2a: "不用註冊，網址不會被儲存，報告當場產生。深度檢測（全站抽樣 20 頁＋安全檢查）分享連結就解鎖。",
    faq3q: "分數怎麼算的？",
    faq3a: "程式規則，不是 AI 感覺：通過滿分、警告半分、不通過零分，五個面向加權。85 分以上算好、95 以上才優秀。網頁版設計分是程式估計，不是真渲染量測。",
    faq4q: "能幫我直接修好嗎？",
    faq4a: "機械項目（缺的標籤、robots.txt、網站地圖、安全標頭）可用免費 CLI 修，它會開一個修復 PR 給你先看再合併。文字和內容還是你自己決定。",
    errRepoNotFound: "找不到這個倉庫——可能不存在，或是私人倉庫。",
    errRepoNotFoundNext: ["檢查 owner/repo 有沒有打錯", "私人倉庫不能在這裡檢測；改用 CLI 帶你自己的 GITHUB_TOKEN"],
    errRepoRate: "GitHub 免費 API 次數暫時用完了（未登入每小時 60 次）。",
    errRepoRateNext: ["等一下再試", "或用 CLI 帶你自己的 GITHUB_TOKEN，額度比較高"],
    errRepoInvalid: "請輸入 owner/repo 或 github.com 網址。",
    errRepoInvalidNext: ["例如 facebook/react", "或直接貼完整的 github.com 網址"],
  },
};

// /zh/ declares data-default-lang="zh" so the Traditional Chinese page
// opens in Chinese regardless of browser language; the toggle still works.
let lang = document.documentElement.dataset.defaultLang === "zh" ? "zh"
  : (navigator.language || "en").toLowerCase().startsWith("zh") ? "zh" : "en";
let lastReport = null;
let lastCrawl = null;
let auditMode = "single"; // "single" | "crawl"
let intentChoice = "auto"; // "auto" | "public" | "private"
let compareInfo = null; // { prev, date } from localStorage, set once per audit
// Which AI the fix list ("施工單") is formatted for. Remembered on
// this device only; formats differ because the tools work differently.
let aiTool = (() => { try { const v = localStorage.getItem("site-health:ai-tool"); return AI_TOOLS.includes(v) ? v : "claude"; } catch { return "claude"; } })();
function renderAiToolSwitch() {
  document.querySelectorAll("[data-ai-tool-switch]").forEach((el) => {
    el.innerHTML = AI_TOOLS.map((t) =>
      `<button type="button" class="ai-tool-btn${t === aiTool ? " is-active" : ""}" data-ai-tool="${t}" aria-pressed="${t === aiTool}">${AI_TOOL_LABEL[t]}</button>`).join("");
  });
  for (const id of ["fixprompt-btn", "crawl-fixprompt-btn"]) {
    const btn = $(id); if (btn) btn.textContent = I18N[lang].fixPromptFor(AI_TOOL_LABEL[aiTool]);
  }
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest?.("[data-ai-tool]");
  if (!btn) return;
  aiTool = btn.dataset.aiTool;
  try { localStorage.setItem("site-health:ai-tool", aiTool); } catch { /* optional */ }
  renderAiToolSwitch();
});
const $ = (id) => document.getElementById(id);

function applyLang() {
  document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (I18N[lang][key]) el.textContent = I18N[lang][key];
  });
  $("lang-toggle").textContent = lang === "zh" ? "EN" : "繁中";
  renderAiToolSwitch();
  if (xSimReady) { renderXSimInputs(); runXSim(); if (lastXDraft) renderXDraft(lastXDraft); }
  if (lastReport) renderAutofix();
  if (lastCrawl) renderCrawl(lastCrawl);
  else if (lastReport) render(lastReport);
}

// Deep check (whole-site sample + security layer) unlocks by sharing.
// Honest intent-based unlock: sharing cannot be verified, so tapping
// share / copying the link unlocks it — no fake verification. Stored
// in this browser only, permanent on this device.
const UNLOCK_KEY = "site-health:deep-unlock";
const isUnlocked = () => { try { return !!localStorage.getItem(UNLOCK_KEY); } catch { return false; } };
async function shareAndUnlock() {
  const shareData = buildShareData(lastReport, lang, I18N[lang].shareText);
  try {
    if (navigator.share) await navigator.share(shareData);
    else await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
  } catch (err) {
    if (err?.name === "AbortError") return false; // user cancelled the share sheet
    try { await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`); } catch { /* still unlock: intent shown */ }
  }
  try { localStorage.setItem(UNLOCK_KEY, String(Date.now())); } catch { /* private mode */ }
  $("unlock-panel").hidden = true;
  $("status").textContent = I18N[lang].unlocked;
  // Analytics marker for the 30-day judgement (no personal data).
  try { history.pushState(null, "", "#deep-unlock"); } catch { /* file:// etc. */ }
  if (lastReport) render(lastReport); // reveal the security layer in place
  return true;
}
$("unlock-share-btn").addEventListener("click", async () => {
  if (await shareAndUnlock()) {
    setMode("crawl");
    if ($("url-input").value.trim()) $("audit-form").requestSubmit();
    else $("url-input").focus();
  }
});

function setMode(mode) {
  auditMode = mode;
  for (const [id, active] of [["mode-single", mode === "single"], ["mode-crawl", mode === "crawl"], ["mode-pk", mode === "pk"]]) {
    $(id).classList.toggle("is-active", active);
    $(id).setAttribute("aria-pressed", String(active));
  }
}
$("deep-cta-btn").addEventListener("click", async () => {
  if (await shareAndUnlock()) {
    setMode("crawl");
    // Keep a URL the user just typed; only fall back to the audited
    // site when the input is empty or still shows it.
    if (lastReport?.finalUrl
      && (!$("url-input").value.trim() || $("url-input").value.trim() === lastReport.finalUrl)) {
      $("url-input").value = lastReport.finalUrl;
    }
    if ($("url-input").value.trim()) $("audit-form").requestSubmit();
  }
});
$("mode-single").addEventListener("click", () => { setMode("single"); $("pk-row").hidden = true; $("pk-hint").hidden = true; });
function setIntent(choice) {
  intentChoice = choice;
  for (const [id, active] of [["intent-auto", choice === "auto"], ["intent-public", choice === "public"], ["intent-private", choice === "private"]]) {
    const el = $(id); if (!el) continue;
    el.classList.toggle("is-active", active);
    el.setAttribute("aria-pressed", String(active));
  }
}
for (const choice of ["auto", "public", "private"]) {
  $(`intent-${choice}`)?.addEventListener("click", () => {
    setIntent(choice);
    // Re-run in place when a result is on screen: the override must be
    // one tap, not a fresh hunt for the URL.
    if (lastReport?.finalUrl && auditMode === "single") {
      $("url-input").value = lastReport.finalUrl;
      $("audit-form").requestSubmit();
    }
  });
}
$("mode-pk").addEventListener("click", () => { setMode("pk"); $("pk-row").hidden = false; $("pk-hint").hidden = false; $("url-input-b").focus(); });
$("mode-crawl").addEventListener("click", () => {
  if (isUnlocked()) { setMode("crawl"); $("pk-row").hidden = true; $("pk-hint").hidden = true; return; }
  // Unlock panel lives in the result, after the score — never mid-flow.
  $("status").textContent = I18N[lang].unlockAfterBasic;
  $("url-input").focus();
});

$("lang-toggle").addEventListener("click", () => {
  lang = lang === "zh" ? "en" : "zh";
  applyLang();
});
$("style-toggle").addEventListener("change", () => { if (lastReport) render(lastReport); });

$("import-file").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file || !lastReport) return;
  try {
    const metrics = JSON.parse(await file.text());
    if (metrics.kind !== "design-deep-metrics" || !Array.isArray(metrics.viewports)) {
      throw new Error("bad metrics file");
    }
    const { mergeRenderedMetrics } = await loadEngine();
    render(mergeRenderedMetrics(lastReport, metrics));
    $("import-status").textContent = I18N[lang].importOk;
  } catch {
    $("import-status").textContent = I18N[lang].importErr;
  } finally {
    e.target.value = "";
  }
});

// Backend endpoints in order: same origin (Cloudflare Pages deploy), then
// the project's public Pages backend (lets the GitHub Pages static copy run
// real audits too), then the CORS-proxy fallback below.
const API_ENDPOINTS = ["/api/audit", "https://audit.taicalc.com/api/audit"];

async function auditViaApi(url, crawlPages = 0) {
  let lastErr;
  for (const base of API_ENDPOINTS) {
    try {
      const resp = await fetch(`${base}?url=${encodeURIComponent(url)}${crawlPages ? `&crawl=${crawlPages}` : ""}${intentChoice !== "auto" ? `&intent=${intentChoice}` : ""}`, { signal: AbortSignal.timeout(crawlPages ? 60000 : 30000) });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || data?.error) {
        const err = new Error(data?.error || `api ${resp.status}`);
        // A coded error is a verdict about the target URL (invalid,
        // blocked, timeout, not a page…), not an API outage: surface it
        // as-is and never retry through the CORS proxy, which would
        // bypass the backend's SSRF guards.
        if (data?.code) err.code = data.code;
        throw err;
      }
      return { report: data, viaProxy: false };
    } catch (err) { if (err.code) throw err; lastErr = err; }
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
  const { analyze, enrichReport } = await loadEngine();
  const base = analyze(page.html, {
    url, finalUrl: page.finalUrl, status: page.status ?? undefined,
    robotsTxt, sitemap, llmsTxt, viaProxy: true,
    intent: intentChoice === "auto" ? undefined : intentChoice,
  });
  return { report: enrichReport(base, page.html), viaProxy: true };
}

const icon = { pass: "✓", warn: "!", fail: "✗", unknown: "?", skipped: "–" };
// Evidence may be a plain string (SEO checks) or { en, zh } (design and
// traffic checks). Pick the current language; fall back to the string.
const evText = (c, l = lang) => {
  const e = c?.evidence;
  if (typeof e !== "string") return e?.[l] || e?.en || c?.evidenceText || "";
  if (l !== "zh") return e;
  // Engine evidence strings are English; translate the common shapes so
  // the Chinese UI never shows raw "missing" / "not found" to visitors.
  return e
    .replace(/^missing( \(.*\))?$/, (m, rest) => "缺少" + (rest ? rest.replace("X falls back to Open Graph, often as a small card", "X 會退回用 Open Graph，通常是小卡") : ""))
    .replace(/^not found$/, "找不到")
    .replace(/^no JSON-LD$/, "沒有結構化資料（JSON-LD）")
    .replace(/^no H1$/, "沒有大標題（H1）")
    .replace(/^no headings$/, "沒有任何標題")
    .replace(/^no semantic landmarks$/, "沒有語意地標")
    .replace(/^no rel=icon declared$/, "沒有宣告網站小圖示")
    .replace(/no rel=icon declared/g, "沒有宣告網站小圖示")
    .replace(/\/favicon\.ico missing \(Bing\/older browsers show a default or stale icon\)/g, "/favicon.ico 實檔缺失（Bing／舊瀏覽器會顯示預設或舊圖標）")
    .replace(/apple-touch-icon missing \(iOS home-screen icon\)/g, "缺 apple-touch-icon（iOS 加到主畫面的圖示）")
    .replace(/no web manifest with 192 \+ 512 icons/g, "沒有含 192＋512 圖示的 manifest")
    .replace(/manifest icons incomplete \(sizes: ([^;]*); want 192 \+ 512\)/g, "manifest 圖示不齊（現有尺寸：$1；要 192＋512）")
    .replace(/rel=icon declared/g, "已宣告 rel=icon")
    .replace(/\/favicon\.ico present/g, "/favicon.ico 實檔在")
    .replace(/apple-touch-icon present/g, "apple-touch-icon 在")
    .replace(/manifest 192\+512 icons/g, "manifest 192＋512 圖示齊")
    .replace(/; missing: /g, "；缺：")
    .replace(/\(declared; icon files not probed on this path\)/g, "（已宣告；此路徑未探測實檔）")
    .replace(/\((\d+) part\(s\) unverifiable, not penalised\)/g, "（$1 項探不到，不扣分）")
    .replace(/^(\d+) chars \(short\): /, "只有 $1 字元（太短）：")
    .replace(/^(\d+) chars \(long\): /, "$1 字元（太長）：")
    .replace(/^(\d+) internal link\(s\)$/, "站內連結 $1 個")
    .replace(/^~?(\d+) words of static text \(near-empty shell\?\)$/, "靜態文字約 $1 個詞（幾乎是空殼頁）")
    .replace(/og:description missing/g, "缺 og:description")
    .replace(/og:title missing/g, "缺 og:title");
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Impact x effort matrix: program-drawn SVG scatter, job ids labelled,
// quadrant names in plain language. Effort is an estimate (labelled).
const consequenceOf = (c) => c.consequence || engine?.consequenceFor(c.id) || null;

// One self-contained segment per job: paste to any AI and it can fix
// just this item. Tier segments bundle one priority level.
function jobPrompt(c, siteUrl) {
  return buildJobOrder(c, (x) => evText(x, "en"), {
    tool: aiTool, siteUrl, scope: `on ${siteUrl}`,
    retestTail: I18N[lang].retestTail(retestLink(siteUrl)),
  });
}
function planItemsOf(report) {
  const tiers = report?.actionPlan?.tiers || {};
  return [...(tiers.P0 || []), ...(tiers.P1 || []), ...(tiers.P2 || [])];
}
function renderTierCopy(el, report) {
  if (!el) return;
  const tiers = report?.actionPlan?.tiers || {};
  el.innerHTML = ["P0", "P1", "P2"]
    .filter((tier) => (tiers[tier] || []).length)
    .map((tier) => `<button type="button" class="copy-tier-btn" data-copy-tier="${tier}">${esc(I18N[lang].copyTier(tier, tiers[tier].length))}</button>`)
    .join("");
}
document.addEventListener("click", async (e) => {
  const jobBtn = e.target.closest("[data-copy-job]");
  const tierBtn = e.target.closest("[data-copy-tier]");
  if (!jobBtn && !tierBtn) return;
  const report = lastCrawl || lastReport;
  if (!report) return;
  const siteUrl = report.finalUrl || report.homeUrl || "";
  let text = "";
  if (jobBtn) {
    const item = planItemsOf(report).find((c) => c.jobId === jobBtn.dataset.copyJob);
    if (!item) return;
    text = jobPrompt(item, siteUrl);
  } else {
    const items = report.actionPlan?.tiers?.[tierBtn.dataset.copyTier] || [];
    text = buildWorkOrder(items, (x) => evText(x, "en"), {
      tool: aiTool, siteUrl, scope: `on ${siteUrl} (${tierBtn.dataset.copyTier} segment)`,
      retestTail: I18N[lang].retestTail(retestLink(siteUrl)),
    });
  }
  await navigator.clipboard.writeText(text);
  const btn = jobBtn || tierBtn;
  const original = btn.textContent;
  btn.textContent = I18N[lang].copied;
  setTimeout(() => { btn.textContent = original; }, 2000);
});

function showError(code, techDetail) {
  const key = ERROR_KEY[code] || "error";
  $("error-title").textContent = I18N[lang].errTitle;
  $("error-body").textContent = I18N[lang][key];
  const next = I18N[lang][`${key}Next`] || I18N[lang].errGenericNext;
  $("error-next").innerHTML = next.map((s) => `<li>${esc(s)}</li>`).join("");
  $("error-tech").textContent = techDetail || code || "";
  $("error-panel").hidden = false;
  $("error-panel").scrollIntoView({ behavior: scrollBehavior(), block: "center" });
}

// Older API responses may lack job ids; number them client-side in
// tier order so report, matrix and fix spec still share one numbering.
function ensureJobIds(plan) {
  if (!plan?.tiers) return;
  let seq = 0;
  for (const tier of ["P0", "P1", "P2"]) {
    for (const item of plan.tiers[tier] || []) {
      seq++;
      if (!item.jobId) item.jobId = `J${String(seq).padStart(2, "0")}`;
    }
  }
}

// Fix-plan items are an accordion: title + plain consequence always
// visible, evidence/fix/copy fold open on tap. Job ids live in the
// technical-evidence line, never in the title row.
function planItemHtml(c, i = 0, extra = "") {
  const cons = consequenceOf(c);
  const open = i === 0;
  return `
    <li class="job-item${open ? " is-open" : ""}">
      <button type="button" class="job-head-btn" aria-expanded="${open}">
        <span class="tier tier-${c.tier}">${c.tier}</span>
        <span class="fix-head">${esc(c.title[lang])}</span>${extra}
        <span class="job-chevron" aria-hidden="true">▾</span>
      </button>
      ${cons ? `<p class="consequence">${esc(cons[lang])}</p>` : ""}
      <div class="job-body"${open ? "" : " hidden"}>
        <p class="fix-body">${esc(c.fix[lang])}</p>
        <p class="fix-meta">${I18N[lang].effort(c.effortHours)} · ${I18N[lang].verifyLabel}: ${esc(c.verify[lang])}</p>
        <p class="job-tech">${I18N[lang].techEvidence}: ${esc(c.jobId || "")} · ${esc(evText(c))}</p>
        <p class="job-actions"><button type="button" class="copy-job-btn" data-copy-job="${esc(c.jobId || "")}">${I18N[lang].copyJob}</button></p>
      </div>
    </li>`;
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest?.(".job-head-btn");
  if (!btn) return;
  const item = btn.closest(".job-item");
  const body = item.querySelector(".job-body");
  const open = item.classList.toggle("is-open");
  btn.setAttribute("aria-expanded", String(open));
  body.hidden = !open;
});

// Severity tabs (P0/P1/P2), P0 shown first. onTier lets the single-page
// result slot the share-unlock panel after the 3rd P0 item.
function renderPlanTabs(tabsEl, listEl, tiers, extraOf, onTier) {
  const present = ["P0", "P1", "P2"].filter((tier) => (tiers[tier] || []).length);
  let active = present[0] || "P0";
  const draw = () => {
    tabsEl.innerHTML = present.map((tier) =>
      `<button type="button" role="tab" class="plan-tab${tier === active ? " is-active" : ""}" data-tier="${tier}" aria-selected="${tier === active}">${esc(I18N[lang]["tab" + tier])} (${tiers[tier].length})</button>`).join("");
    listEl.innerHTML = (tiers[active] || [])
      .map((c, i) => planItemHtml(c, i, extraOf ? extraOf(c) : "")).join("");
    if (onTier) onTier(active, listEl);
  };
  tabsEl.onclick = (e) => {
    const btn = e.target.closest?.("[data-tier]");
    if (!btn) return;
    active = btn.dataset.tier;
    draw();
  };
  draw();
  return present.length;
}

function renderMatrix(el, items) {
  const list = (items || []).filter((c) => typeof c.impact === "number");
  if (!list.length) { el.innerHTML = ""; return; }
  const W = 360, H = 250, L = 34, R = 14, T = 16, B = 34;
  const maxImpact = Math.max(12, ...list.map((c) => c.impact));
  const x = (h) => L + (Math.sqrt(Math.min(h, 9)) / 3) * (W - L - R);
  const y = (v) => T + (1 - v / maxImpact) * (H - T - B);
  const midX = x(1.5), midY = y(maxImpact / 2);
  const color = { P0: "var(--fail)", P1: "var(--warn)", P2: "var(--muted)" };
  const seenAt = new Map();
  const dots = list.slice(0, 24).map((c) => {
    // Deterministic jitter so identical impact/effort jobs stay readable.
    const key = `${c.effortHours}|${c.impact}`;
    const dup = seenAt.get(key) || 0;
    seenAt.set(key, dup + 1);
    const cx = x(c.effortHours || 1) + (dup % 3 - 1) * 13;
    const cy = y(c.impact) + Math.floor(dup / 3) * 13;
    return `
    <g><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="11"
      fill="none" stroke="${color[c.tier] || "var(--muted)"}" stroke-width="1.6"/>
    <text x="${cx.toFixed(1)}" y="${(cy + 3.5).toFixed(1)}"
      text-anchor="middle" font-size="8.5" fill="var(--ink)" font-family="var(--mono)">${esc((c.jobId || "").replace("J0", "J"))}</text></g>`;
  }).join("");
  el.innerHTML = `<svg class="matrix-svg" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="${esc(I18N[lang].matrixTitle)}">
    <rect x="${L}" y="${T}" width="${midX - L}" height="${midY - T}" fill="rgba(157,255,87,.07)"/>
    <line x1="${midX}" y1="${T}" x2="${midX}" y2="${H - B}" stroke="var(--line)"/>
    <line x1="${L}" y1="${midY}" x2="${W - R}" y2="${midY}" stroke="var(--line)"/>
    <line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="var(--muted)"/>
    <line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="var(--muted)"/>
    <text x="${L + 4}" y="${T + 14}" font-size="11" fill="var(--signal)" font-weight="700">${I18N[lang].quadFirst}</text>
    <text x="${W - R - 4}" y="${T + 14}" font-size="11" fill="var(--muted)" text-anchor="end">${I18N[lang].quadPlan}</text>
    <text x="${L + 4}" y="${H - B - 6}" font-size="11" fill="var(--muted)">${I18N[lang].quadLater}</text>
    <text x="${W - R - 4}" y="${H - B - 6}" font-size="11" fill="var(--muted)" text-anchor="end">${I18N[lang].quadLast}</text>
    <text x="${L}" y="${H - 8}" font-size="11" fill="var(--muted)">${I18N[lang].axisEffort}</text>
    <text x="4" y="${T + 4}" font-size="11" fill="var(--muted)">${I18N[lang].axisImpact}</text>
    ${dots}</svg>`;
}

function renderDiff(report) {
  const box = $("diff-block");
  if (!compareInfo?.summary) { box.hidden = true; return; }
  const prev = compareInfo.summary;
  // Compare like with like: if one side included the (unlocked)
  // security layer and the other did not, drop security ids from both
  // instead of reporting them as fixed/new.
  const secMismatch = !(prev.securityIncluded && isUnlocked());
  const clean = (list) => (list || []).filter(
    (i) => !secMismatch || !i.id.startsWith("sec-"));
  const prevList = clean(prev.issueList);
  const curList = clean(report.issueList);
  const curIds = new Set(curList.map((i) => i.id));
  const prevIds = new Set(prevList.map((i) => i.id));
  const fixed = prevList.filter((i) => !curIds.has(i.id));
  const fresh = curList.filter((i) => !prevIds.has(i.id));
  const still = curList.filter((i) => prevIds.has(i.id));
  const scoreLine = [
    ["SEO", prev.score, report.score],
    [I18N[lang].scoreDesign, prev.designScore, report.design?.score],
    [I18N[lang].scoreSecurity, prev.securityScore,
      isUnlocked() ? report.security?.score : null],
  ].filter(([, a, b]) => typeof a === "number" && typeof b === "number")
    .map(([label, a, b]) => `${label} ${a} → ${b} (${b - a > 0 ? "+" : ""}${b - a})`)
    .join(" · ");
  const list = (label, items) => `<p class="diff-line"><strong>${label} (${items.length})</strong>${
    items.length ? "：" + items.slice(0, 8).map((i) => esc(i.title[lang] || i.id)).join("、")
      : "：" + I18N[lang].diffNone}</p>`;
  box.hidden = false;
  $("diff-summary").textContent = I18N[lang].diffTitle(compareInfo.date);
  $("diff-body").innerHTML = `<p class="diff-line">${esc(scoreLine)}</p>
    ${list(I18N[lang].diffFixed, fixed)}${list(I18N[lang].diffNew, fresh)}${list(I18N[lang].diffStill, still)}`;
}

// One score-colour rule site-wide: 0-49 red-orange, 50-79 amber,
// 80-100 teal. Sample card, trio, bars, PK and badge all follow it.
const scoreColor = (s) => s === null || s === undefined ? "var(--muted)"
  : s >= 80 ? "var(--signal)" : s >= 50 ? "var(--warn)" : "var(--fail)";

// Motion (2026-12-17): count-up scores, pie slices grow in order, bars
// grow, panels fade. prefers-reduced-motion gets the static version:
// final numbers immediately, no animation (CSS kills the rest).
const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const scrollBehavior = () => reducedMotion() ? "auto" : "smooth";
function animateCount(el, value) {
  if (!el) return;
  if (typeof value !== "number" || reducedMotion()) {
    el.textContent = value ?? "—";
    return;
  }
  if (el._countRaf) cancelAnimationFrame(el._countRaf);
  const dur = 750, start = performance.now();
  el.textContent = "0";
  const tick = (now) => {
    const t = Math.min(1, (now - start) / dur);
    el.textContent = Math.round(value * (1 - Math.pow(1 - t, 3)));
    if (t < 1) el._countRaf = requestAnimationFrame(tick);
    else el.textContent = value;
  };
  el._countRaf = requestAnimationFrame(tick);
}
function animateCounts(root) {
  root?.querySelectorAll("[data-count]").forEach((el) =>
    animateCount(el, Number(el.dataset.count)));
}


// Design rule (2026-12-21): a score needs a judgment sentence under it —
// the most serious thing and what to fix first — plus the assumption
// line (scope-tags) right below, so nobody has to guess what the number
// means. Single page: most serious = highest-impact P0; fix first =
// P0[0] (best impact per hour). Crawl: tiers are sorted by affected
// pages, so P0[0] is both. No P0: name the next item; nothing at all:
// say it is healthy.
function judgmentLine(tiers, crawl = false) {
  const zh = lang === "zh";
  const p0 = tiers?.P0 || [];
  const rest = [...(tiers?.P1 || []), ...(tiers?.P2 || [])];
  if (!p0.length && !rest.length) {
    return zh ? "沒有要修的急件——分數健康，維持就好。"
      : "Nothing urgent to fix — scores are healthy; keep it up.";
  }
  if (!p0.length) {
    const t = rest[0].title[lang];
    return zh ? `沒有最急項目；下一件先看「${t}」。`
      : `No urgent items; look at \u201c${t}\u201d next.`;
  }
  const first = p0[0];
  const worst = crawl ? first
    : [...p0].sort((a, b) => (b.impact || 0) - (a.impact || 0))[0];
  const count = zh ? `共 ${p0.length} 件最急項目`
    : `${p0.length} urgent item${p0.length === 1 ? "" : "s"}`;
  if (worst.id === first.id) {
    const pages = crawl && first.affectedPages
      ? (zh ? `（影響 ${first.affectedPages} 頁）` : ` (affects ${first.affectedPages} page${first.affectedPages === 1 ? "" : "s"})`)
      : "";
    return zh ? `最嚴重的是「${worst.title.zh}」${pages}，先修它——${count}。`
      : `Most serious: \u201c${worst.title.en}\u201d${pages} — fix it first (${count}).`;
  }
  return zh
    ? `最嚴重的是「${worst.title.zh}」；先修「${first.title.zh}」（影響大、工時短）——${count}。`
    : `Most serious: \u201c${worst.title.en}\u201d; fix \u201c${first.title.en}\u201d first (big impact, short job) — ${count}.`;
}

async function render(report) {
  await loadEngine();
  lastReport = report;
  lastCrawl = null;
  document.body.classList.add("has-result");
  $("crawl-result").hidden = true;
  $("result").hidden = false;
  $("result-mode-tag").textContent = I18N[lang].resultModeSingle;
  $("retest-summary").textContent = `${report.finalUrl} · ${I18N[lang].resultModeSingle}`;
  $("audited-url-top").textContent = report.finalUrl;
  const trio = (id, value) => {
    const el = $(id);
    el.style.color = scoreColor(value);
    animateCount(el, value);
  };
  trio("trio-seo", report.score);
  trio("trio-design", report.design?.score);
  if (isUnlocked()) trio("trio-security", report.security?.score);
  else { const el = $("trio-security"); el.innerHTML = `${esc(I18N[lang].lockedShort)}<small>${esc(I18N[lang].sampleLockedSub)}</small>`; el.style.color = "var(--signal)"; el.classList.add("is-locked"); }
  if (isUnlocked()) $("trio-security").classList.remove("is-locked");
  $("scope-tags").textContent = I18N[lang].scopeTagsSingle;
  report.issueList = [...(report.checks || []), ...(report.design?.checks || []),
    ...(isUnlocked() ? (report.security?.checks || []) : [])]
    .filter((c) => c.status === "fail" || c.status === "warn")
    .map((c) => ({ id: c.id, title: c.title }));
  renderDiff(report);
  renderTrend(report);
  renderAutofix();
  $("print-meta").textContent = I18N[lang].printMeta(
    report.finalUrl, new Date().toLocaleDateString(lang === "zh" ? "zh-TW" : "en"));
  $("deep-cta").hidden = isUnlocked();
  $("unlock-panel").hidden = isUnlocked();
  $("grade").textContent = report.blockedByWaf
    ? (lang === "zh" ? "無法檢測：被網站防護擋下了" : "Cannot audit: blocked by the site's protection")
    : `${report.grade} · ${engine.gradeLabel(report.score, lang)} · ${report.stack}`;
  const notes = [report.viaProxy ? I18N[lang].proxyNote : I18N[lang].apiNote];
  if (report.blockedByWaf) notes.push(lang === "zh"
    ? "這不是你的網站有問題，是對方網站的防護（WAF）擋下了我們的抓取，所以這次無法檢測、也不給分。請改用本機 CLI：node bin/seo-audit.mjs <url>"
    : "This is not a problem with the site: its protection (WAF) blocked our fetch, so this audit cannot run and no score is given. Run the local CLI instead: node bin/seo-audit.mjs <url>");
  if (report.caps?.length) notes.push((lang === "zh" ? "致命錯誤封頂：" : "Hard caps: ") +
    report.caps.map((c) => `${c.reason} → max ${c.limit}`).join("; "));
  if (report.unknownCount) notes.push(I18N[lang].unknownNote(report.unknownCount));
  if (report.scope?.note) notes.push(report.scope.note[lang]);
  if (report.status === 404) notes.push(I18N[lang].notFoundNote);
  const cmp = $("compare-line");
  if (compareInfo && report.score !== null) {
    cmp.hidden = false;
    cmp.textContent = I18N[lang].compareLine(compareInfo.prev, report.score, compareInfo.date);
  } else cmp.hidden = true;
  $("fetch-note").textContent = notes.join(" ");

  // Weight pie: slice size = share of the total (30/25/20/15/10),
  // centre = the total score; rows below carry score, share and points lost.
  const pieC = 2 * Math.PI * 52;
  let pieOff = 0;
  const pieSegs = report.dimensions.map((d, i) => {
    const seg = (d.weight / 100) * pieC;
    const mid = -90 + (pieOff / pieC) * 360 + d.weight * 1.8;
    const lx = 70 + 52 * Math.cos(mid * Math.PI / 180);
    const ly = 70 + 52 * Math.sin(mid * Math.PI / 180);
    const dash = `${Math.max(seg - 2, 0).toFixed(1)} ${(pieC - seg + 2).toFixed(1)}`;
    const s = `<circle class="pie-seg stroke-${d.id} pie-seg-anim" style="--i:${i};--dash:${dash}" transform="rotate(-90 70 70)" cx="70" cy="70" r="52" stroke-dasharray="${dash}" stroke-dashoffset="${(-pieOff).toFixed(1)}"/>` +
      `<text class="pie-pct pie-pct-anim" style="--i:${i}" x="${lx.toFixed(0)}" y="${ly.toFixed(0)}">${d.weight}%</text>`;
    pieOff += seg;
    return s;
  }).join("");
  const pieHtml = `<div class="weight-pie-wrap result-pie-wrap">
    <svg class="weight-pie pie-anim" viewBox="0 0 140 140" role="img" aria-label="${esc(report.dimensions.map((d) => `${d[lang]} ${d.weight}%`).join(", "))}">
      ${pieSegs}
      <text class="pie-center-num" x="70" y="72"${typeof report.score === "number" ? ` data-count="${report.score}"` : ""}>${report.score ?? "—"}</text>
      <text class="pie-center-label" x="70" y="90">${esc(I18N[lang].pieCenter)}</text>
    </svg>
  </div>`;
  $("dimensions").innerHTML = pieHtml + report.dimensions.map((d) => {
    const lost = d.score === null || d.score === undefined ? null
      : Math.round((100 - d.score) * d.weight / 100 * 10) / 10;
    return `
    <div class="dim-row">
      <span class="dim-name"><i class="swatch seg-${d.id}"></i>${esc(d[lang])}<span class="dim-weight">${esc(I18N[lang].dimWeight(d.weight))}</span>${lost > 0 ? `<span class="dim-lost">${esc(I18N[lang].dimLost(lost))}</span>` : ""}</span>
      <span class="dim-score"${typeof d.score === "number" ? ` data-count="${d.score}"` : ""}>${d.score ?? "—"}</span>
      <div class="dim-bar"><div class="dim-fill" style="width:${d.score ?? 0}%;background:${scoreColor(d.score)}"></div></div>
    </div>`; }).join("");
  animateCounts($("dimensions"));

  // Visual summary: design + traffic bars join the dimension bars above
  // (same row pattern, numbers always shown — never colour alone), plus
  // a P0/P1/P2 distribution bar with item counts and estimated hours.
  const barRow = (label, score, cls) => `
    <div class="dim-row">
      <span class="dim-name">${esc(label)}</span>
      <span class="dim-score"${typeof score === "number" ? ` data-count="${score}"` : ""}>${score ?? "—"}</span>
      <div class="dim-bar"><div class="dim-fill ${cls}" style="width:${score ?? 0}%;background:${scoreColor(score)}"></div></div>
    </div>`;
  $("summary-chart").innerHTML =
    barRow(I18N[lang].chartDesign, report.design?.score, "fill-design") +
    barRow(I18N[lang].chartSecurity, isUnlocked() ? report.security?.score : null, "fill-security") +
    (report.intent?.mode === "private" ? "" : barRow(I18N[lang].chartTraffic, report.trafficReadiness?.score, "fill-traffic"));
  animateCounts($("summary-chart"));
  $("security-checks").innerHTML = !isUnlocked()
    ? `<p class="fix-body">${I18N[lang].securityLocked}</p>
       <p><button type="button" id="security-unlock-btn" class="unlock-inline-btn">${I18N[lang].unlockShare}</button></p>`
    : (report.security?.checks || []).map((c) => `<div class="check-row">
      <span class="st-${c.status}">${icon[c.status] || "i"}</span>
      <span>${esc(c.title[lang])}</span>
      <span class="evidence">${esc(evText(c))}</span>
    </div>`).join("");
  const tiers = report.actionPlan?.tiers || { P0: [], P1: [], P2: [] };
  const tierStats = ["P0", "P1", "P2"].map((tier) => ({
    tier,
    count: tiers[tier].length,
    hours: Math.round(tiers[tier].reduce((s, c) => s + (c.effortHours || 0), 0) * 10) / 10,
  }));
  const totalHours = tierStats.reduce((s, t) => s + t.hours, 0);
  $("plan-chart").innerHTML = totalHours > 0 ? `
    <p class="check-group">${I18N[lang].chartPlan}</p>
    <div class="plan-bar" role="img" aria-label="${tierStats.map((t) => `${t.tier} ${t.count} ${I18N[lang].chartItems} ${I18N[lang].effort(t.hours)}`).join(", ")}">
      ${tierStats.filter((t) => t.hours > 0).map((t) =>
        `<span class="plan-seg seg-${t.tier}" style="width:${Math.max(6, (t.hours / totalHours) * 100)}%">${t.tier}</span>`).join("")}
    </div>
    <p class="plan-legend">${tierStats.map((t) =>
      `<span><i class="swatch seg-${t.tier}"></i>${t.tier} · ${t.count} ${I18N[lang].chartItems} · ${I18N[lang].effort(t.hours)}</span>`).join("")}</p>` : "";

  const plan = report.actionPlan;
  ensureJobIds(plan);
  const verdict = plan?.verdict;
  $("verdict-title").textContent = verdict ? verdict.title[lang] : "";
  $("verdict-title").dataset.level = verdict?.level || "";
  $("verdict-reason").textContent = verdict ? verdict.reason[lang] : "";
  renderSiteTypeChecks(report);
  $("site-type-line").textContent = report.siteType
    ? `${I18N[lang].siteTypeLabel}: ${report.siteType.label[lang]} (${report.siteType.confidence})` +
      (report.design ? ` · ${I18N[lang].designScoreLabel}: ${report.design.score ?? "—"}/100` : "")
    : "";

  $("summary-line").textContent = report.blockedByWaf
    ? $("grade").textContent
    : judgmentLine(plan?.tiers);
  const intentBanner = $("intent-banner");
  if (intentBanner) {
    const intent = report.intent;
    intentBanner.hidden = !intent;
    intentBanner.textContent = intent
      ? intent.note[lang] + (intent.signals?.length
        ? " " + intent.signals.map((sig) => sig[lang]).join("；") : "")
        + (report.designDirection?.summary ? " " + report.designDirection.summary[lang] : "")
      : "";
  }
  const privateMode = report.intent?.mode === "private";
  for (const id of ["money-fold", "traffic-fold", "growth-fold"]) {
    const el = $(id); if (el) el.hidden = privateMode;
  }
  const unlockPanel = $("unlock-panel");
  const shown = renderPlanTabs($("plan-tabs"), $("p0-list"), plan?.tiers || {}, null,
    (tier, listEl) => {
      // Share-unlock sits after the 3rd P0 item: value first, ask later.
      if (tier === "P0" && listEl.children[2]) listEl.children[2].after(unlockPanel);
      else $("p0-block").after(unlockPanel);
    });
  $("p0-none").hidden = shown > 0;
  renderTierCopy($("tier-copy-row"), report);
  renderMatrix($("matrix-chart"),
    [...(plan?.tiers?.P0 || []), ...(plan?.tiers?.P1 || []), ...(plan?.tiers?.P2 || [])]);

  const showStyle = $("style-toggle").checked;
  $("design-note").textContent = report.design?.mode === "rendered+static"
    ? I18N[lang].designRenderedNote : I18N[lang].designStaticNote;
  $("design-checks").innerHTML = (report.design?.checks || [])
    .filter((c) => showStyle || !c.styleOnly)
    .map((c) => `<div class="check-row">
      <span class="st-${c.status}">${icon[c.status] || "i"}</span>
      <span>${esc(c.title[lang])}${c.styleOnly ? ` <span class="style-tag">${lang === "zh" ? "風格" : "style"}</span>` : ""}</span>
      <span class="evidence">${esc(evText(c))}</span>
    </div>`).join("");


  // Independent subjects: AI readiness + lead check (v1.19.0).
  // Shown beside the three scores; never folded into the SEO total.
  const subjRow = (c) => `<div class="check-row"><span class="st-${c.status}">${icon[c.status] || "i"}</span><span>${esc(c.title[lang])}</span><span class="evidence">${esc(evText(c))}</span></div>`;
  const ai = report.aiReadiness, lead = report.lead, tw = report.taiwan;
  $("subjects-body").innerHTML =
    (ai ? `<p class="fix-head">${esc(I18N[lang].aiSubject)} ${ai.score ?? "—"}/100</p>
      <p class="fix-body">${esc(ai.note[lang])}</p>${ai.items.map(subjRow).join("")}` : "") +
    (lead ? `<p class="fix-head">${esc(I18N[lang].leadSubject)} ${lead.score ?? "—"}/100</p>
      <p class="fix-body">${esc(lead.note[lang])}</p>${lead.checks.map(subjRow).join("")}` : "") +
    (tw ? `<p class="fix-head">${esc(I18N[lang].taiwanSubject)} ${tw.score ?? "—"}/100</p>
      <p class="fix-body">${esc(tw.note[lang])}</p>${tw.checks.map(subjRow).join("")}` : "");
  // Schematic layout map with issue pins (not a screenshot).
  const lm = report.layoutMap;
  if (lm) {
    const regionLabel = { header: lang === "zh" ? "頁首" : "Header", nav: lang === "zh" ? "導覽" : "Nav",
      main: lang === "zh" ? "主內容" : "Main", form: lang === "zh" ? "表單" : "Form",
      footer: lang === "zh" ? "頁尾" : "Footer", page: lang === "zh" ? "整頁設定" : "Page settings" };
    const box = (id) => {
      const r = lm.regions.find((x) => x.id === id);
      const pins = lm.pins.filter((pin) => pin.region === id);
      return `<div class="layout-region${r && !r.present ? " is-absent" : ""}">
        <span class="layout-region-name">${esc(regionLabel[id])}${r && !r.present ? (lang === "zh" ? "（缺）" : " (missing)") : ""}</span>
        ${pins.map((pin) => `<span class="layout-pin st-${pin.status}" title="${esc(pin.title[lang])}">${pin.status === "fail" ? "✗" : "!"}</span>`).join("")}
      </div>`;
    };
    const pagePins = lm.pins.filter((pin) => pin.region === "page");
    $("layout-body").innerHTML = `<p class="fix-body">${esc(lm.note[lang])}</p>
      <div class="layout-map">${box("header")}${box("nav")}${box("main")}${box("form")}${box("footer")}</div>
      ${pagePins.length ? `<p class="fix-body">${esc(regionLabel.page)}：${pagePins.map((pin) => esc(pin.title[lang])).join("、")}</p>` : ""}
      ${lm.pins.length ? lm.pins.map((pin) => `<div class="check-row"><span class="st-${pin.status}">${icon[pin.status] || "i"}</span><span>${esc(pin.title[lang])}</span><span class="evidence">${esc(regionLabel[pin.region])}</span></div>`).join("") : ""}`;
  }

  const money = report.monetization;
  $("monetization").innerHTML = money ? `
    <p class="gate-line ${money.gate.pass ? "gate-pass" : "gate-fail"}"><span class="gate-icon" aria-hidden="true">${money.gate.pass ? "✓" : "✗"}</span> ${money.gate.pass ? I18N[lang].gatePass : I18N[lang].gateFail}</p>
    <div class="gate-bar" role="img" aria-label="${money.gate.pass ? I18N[lang].gatePass : I18N[lang].gateFail}"><span class="${money.gate.pass ? "gate-fill-pass" : "gate-fill-fail"}" style="width:${money.gate.pass ? 100 : 25}%"></span></div>
    ${money.gate.reasons.map((r) => `<p class="fix-body">${esc(r[lang])}</p>`).join("")}
    ${money.paths.map((path) => `<div class="rec-row">
      <span class="fix-head">${esc(path.title[lang])}</span>
      <p>${I18N[lang].placementLabel}: ${esc(path.placement[lang])}</p>
      <p class="fix-meta">${I18N[lang].warningLabel}: ${esc(path.warning[lang])}</p>
    </div>`).join("")}
    ${money.prerequisites.map((r) => `<p class="fix-body">→ ${esc(r[lang])}</p>`).join("")}` : "";

  const readiness = report.trafficReadiness;
  $("traffic-readiness").innerHTML = readiness ? `
    <p class="fix-head">${readiness.score}/100</p>
    ${readiness.items.map((it) => `<div class="check-row">
      <span class="st-${it.status}">${icon[it.status] || "i"}</span>
      <span>${esc(it.label[lang])}</span>
      <span class="evidence">${esc(evText(it))}</span>
    </div>`).join("")}` : "";

  const growth = report.growth;
  $("growth-note").textContent = growth ? growth.note[lang] : "";
  $("growth-checklist").innerHTML = growth ? growth.items.map((it) => `<li>
      <span class="fix-head">${esc(it.title[lang])}</span>
      <p class="fix-body">${esc(it.body[lang])}</p>
    </li>`).join("") : "";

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
      <span class="evidence">${esc(evText(c))}</span>
    </div>`;
  }).join("");

  $("security-unlock-btn")?.addEventListener("click", () => shareAndUnlock());
  $("cta-mail").href = "https://github.com/lalawgwg99/seo-audit-skill";
}

function renderSiteTypeChecks(report) {
  const box = $("site-type-checks");
  if (!box) return;
  const data = report.siteTypeChecks;
  if (!data?.checks?.length) { box.innerHTML = ""; return; }
  const icon = { pass: "✓", warn: "!", info: "i" };
  box.innerHTML = data.checks.map((c) => `<div class="check-row">
      <span class="st-${c.status}">${icon[c.status] || "i"}</span>
      <span>${esc(c.title[lang])}</span>
      <span class="evidence">${esc(c.evidence[lang])}</span>
    </div>`).join("")
    + `<p class="fix-body">${esc(data.note[lang])}</p>`;
}

function renderSiteAnalysis(r) {
  const box = $("crawl-site-analysis");
  if (!box) return;
  const a = r.siteAnalysis;
  if (!a) { box.innerHTML = ""; return; }
  const depthLine = lang === "zh"
    ? `內鏈深度：最深 ${a.linkDepth.maxDepth} 次點擊，${a.linkDepth.reachablePages} 頁從首頁連得到，${a.linkDepth.unreachablePages} 頁在抽樣內連不到。`
    : `Link depth: max ${a.linkDepth.maxDepth} clicks, ${a.linkDepth.reachablePages} pages reachable from home, ${a.linkDepth.unreachablePages} unreachable within the sample.`;
  box.innerHTML = (a.findings.length
    ? a.findings.map((f) => `<div class="template-group">
        <p class="fix-head">${esc(f.title[lang])} <span class="affected">× ${f.count}</span></p>
        <p class="fix-body">${esc(f.note[lang])}</p>
        ${f.examples.map((u) => `<div class="check-row"><span class="st-warn">!</span><span>${esc(u)}</span></div>`).join("")}
      </div>`).join("")
    : `<p class="fix-body">${lang === "zh" ? "抽樣內無壞連結、孤兒頁、重複標題。" : "No broken links, orphans or duplicate titles in the sample."}</p>`)
    + `<p class="fix-body">${esc(depthLine)}</p>`
    + (a.linkStructure ? `<p class="fix-body">${esc(lang === "zh"
      ? `內鏈結構（啟發式）：孤兒頁 ${a.linkStructure.orphanPages} 頁、死路頁 ${a.linkStructure.deadEndPages} 頁、hub 頁${a.linkStructure.hub ? ` ${a.linkStructure.hub.url}（連出 ${a.linkStructure.hub.outlinks} 頁）` : "：抽樣內找不到"}。`
      : `Link structure (heuristic): ${a.linkStructure.orphanPages} orphan page(s), ${a.linkStructure.deadEndPages} dead end(s), hub${a.linkStructure.hub ? ` ${a.linkStructure.hub.url} (${a.linkStructure.hub.outlinks} outlinks)` : ": none found in sample"}.`)}</p>`
      + `<p class="fix-body">${esc(a.linkStructure.note[lang])}</p>` : "")
    + `<p class="fix-body">${esc(a.boundary[lang])}</p>`;
}

function renderCrawl(r) {
  lastCrawl = r;
  lastReport = null;
  document.body.classList.add("has-result");
  $("result").hidden = true;
  $("crawl-result").hidden = false;
  $("crawl-mode-tag").textContent = I18N[lang].resultModeCrawl;
  const designScores = r.pages.map((p) => p.designScore).filter((s) => typeof s === "number");
  const designAvg = designScores.length
    ? Math.round(designScores.reduce((a, b) => a + b, 0) / designScores.length) : null;
  for (const [id, value] of [["crawl-score", r.averageScore], ["crawl-design", designAvg],
      ["crawl-security", r.security?.score]]) {
    $(id).style.color = scoreColor(value);
    animateCount($(id), value);
  }
  $("crawl-scope-tags").textContent = I18N[lang].scopeTagsCrawl(r.auditedPages, r.totalDiscovered);
  $("crawl-summary").textContent = judgmentLine(r.actionPlan?.tiers, true);
  $("crawl-retest-summary").textContent = `${r.homeUrl} · ${I18N[lang].resultModeCrawl}`;
  $("crawl-worst-note").hidden = !(typeof r.minScore === "number" && r.minScore >= 90);
  $("crawl-url").textContent = r.homeUrl;
  $("crawl-note").textContent = [r.scope?.note?.[lang], r.security?.note?.[lang], r.security?.boundary?.[lang]]
    .filter(Boolean).join(" ");
  const pageBtn = (url) => `<button type="button" class="crawl-page-link" data-page="${esc(url)}">${esc(url)}</button>`;
  $("crawl-worst").innerHTML = r.worstPages.map((pg) => `
    <div class="dim-row">
      <span class="dim-name">${pageBtn(pg.url)}</span>
      <span class="dim-score" data-count="${pg.score}">${pg.score}</span>
      <div class="dim-bar"><div class="dim-fill" style="width:${pg.score}%;background:${scoreColor(pg.score)}"></div></div>
    </div>`).join("");
  animateCounts($("crawl-worst"));
  $("crawl-issues").innerHTML = r.issues.slice(0, 15).map((i) => `<div class="check-row">
      <span class="st-${i.failPages ? "fail" : "warn"}">${i.failPages ? "✗" : "!"}</span>
      <span>${esc(i.title[lang])}</span>
      <span class="evidence">${I18N[lang].affectedPages(i.affectedPages)}</span>
    </div>`).join("");
  ensureJobIds(r.actionPlan);
  const crawlShown = renderPlanTabs($("crawl-plan-tabs"), $("crawl-p0-list"),
    r.actionPlan?.tiers || {},
    (c) => `<span class="affected">${I18N[lang].affectedPages(c.affectedPages)}</span>`);
  $("crawl-p0-none").hidden = crawlShown > 0;
  renderTierCopy($("crawl-tier-copy-row"), r);
  renderMatrix($("crawl-matrix-chart"),
    [...(r.actionPlan?.tiers?.P0 || []), ...(r.actionPlan?.tiers?.P1 || []),
     ...(r.actionPlan?.tiers?.P2 || [])]);
  $("print-meta").textContent = I18N[lang].printMeta(
    r.homeUrl, new Date().toLocaleDateString(lang === "zh" ? "zh-TW" : "en"));
  $("crawl-templates").innerHTML = (r.templateGroups || []).length
    ? r.templateGroups.map((g) => `<div class="template-group">
        <p class="fix-head">${esc(g.pattern)} <span class="affected">${esc(I18N[lang].templatePages(g.pageCount))}</span></p>
        <p class="fix-body">${esc(g.note[lang])} ${esc(g.exampleUrl)}</p>
        ${g.issues.slice(0, 5).map((i) => `<div class="check-row">
          <span class="st-warn">!</span><span>${esc(i.title[lang])}</span>
          <span class="evidence">${I18N[lang].affectedPages(i.affectedPages)}</span></div>`).join("")}
      </div>`).join("")
    : `<p class="fix-body">${lang === "zh" ? "抽樣內無共用版型群組。" : "No shared-template groups in the sample."}</p>`;
  renderSiteAnalysis(r);
  $("crawl-pages").innerHTML = r.pages.map((pg) => `<div class="check-row">
      <span class="st-${pg.score === null ? "fail" : pg.score >= 80 ? "pass" : "warn"}">${pg.score ?? "✗"}</span>
      <span>${pageBtn(pg.url)}</span>
      <span class="evidence">${pg.error ? esc(pg.error) : ""}</span>
    </div>`).join("");
  document.querySelectorAll(".crawl-page-link").forEach((btn) => {
    btn.addEventListener("click", () => {
      setMode("single");
      $("url-input").value = btn.dataset.page;
      $("audit-form").requestSubmit();
    });
  });
}

$("crawl-fixprompt-btn").addEventListener("click", async () => {
  if (!lastCrawl) return;
  const r = lastCrawl;
  const items = [...(r.actionPlan?.tiers?.P0 || []), ...(r.actionPlan?.tiers?.P1 || []),
    ...(r.actionPlan?.tiers?.P2 || [])].slice(0, 15);
  const text = buildWorkOrder(items,
    (c) => `${evText(c, "en")} (affects ${c.affectedPages} sampled page(s), e.g. ${c.exampleUrl || ""})`,
    { tool: aiTool, siteUrl: r.homeUrl,
      scope: `across ${r.homeUrl} (sampled ${r.auditedPages} of ${r.totalDiscovered} pages)`,
      retestTail: I18N[lang].retestTail(retestLink(r.homeUrl)) });
  await navigator.clipboard.writeText(text);
  $("crawl-fixprompt-btn").textContent = I18N[lang].copied;
  setTimeout(() => renderAiToolSwitch(), 2000);
});
$("crawl-share-btn").addEventListener("click", async () => {
  if (!lastCrawl) return;
  const link = `${location.origin}${location.pathname}?url=${encodeURIComponent(lastCrawl.homeUrl)}&crawl=20`;
  await navigator.clipboard.writeText(link);
  $("crawl-share-btn").textContent = I18N[lang].copied;
  setTimeout(() => { $("crawl-share-btn").textContent = I18N[lang].shareLink; }, 2000);
});
$("crawl-download-json-btn").addEventListener("click", () => {
  if (lastCrawl) download("site-crawl-report.json", JSON.stringify(lastCrawl, null, 2), "application/json");
});

$("fixprompt-btn").addEventListener("click", async () => {
  if (!lastReport) return;
  const r = lastReport;
  const items = (r.actionPlan
    ? [...r.actionPlan.tiers.P0, ...r.actionPlan.tiers.P1, ...r.actionPlan.tiers.P2]
    : r.priorities.map((c) => ({ tier: "P1", ...c, verify: { en: "Re-run the audit; this check should pass." }, effortHours: 1 })))
    .slice(0, 15);
  const text = buildWorkOrder(items, (c) => evText(c, "en"), {
    tool: aiTool, siteUrl: r.finalUrl,
    scope: `on ${r.finalUrl} (stack: ${r.stack}, site type: ${r.siteType?.type || "other"})`,
    retestTail: I18N[lang].retestTail(retestLink(r.finalUrl)),
    growth: r.growth || null,
  });
  await navigator.clipboard.writeText(text);
  $("fixprompt-btn").textContent = I18N[lang].copied;
  setTimeout(() => renderAiToolSwitch(), 2000);
});

$("copy-btn").addEventListener("click", async () => {
  if (!lastReport) return;
  const r = lastReport;
  const lines = [
    `SEO audit — ${r.finalUrl}`,
    `Score: ${r.score}/100 (${r.grade})`,
    ...r.dimensions.map((d) => `- ${d[lang]}: ${d.score ?? "—"}/100`),
    r.actionPlan ? `${I18N[lang].verdictTitle}: ${r.actionPlan.verdict.title[lang]}` : "",
    r.design ? `${I18N[lang].designScoreLabel}: ${r.design.score ?? "—"}/100 (${r.design.mode})` : "",
    "",
    ...r.priorities.map((c, i) => `${i + 1}. ${icon[c.status]} ${c.title[lang]} — ${evText(c)}\n   ${c.fix[lang]}`),
  ];
  await navigator.clipboard.writeText(lines.join("\n"));
  $("copy-btn").textContent = I18N[lang].copied;
  setTimeout(() => { $("copy-btn").textContent = I18N[lang].copy; }, 2000);
});

const ERROR_KEY = {
  "invalid-url": "errInvalid", "blocked-url": "errBlocked", "timeout": "errTimeout",
  "not-html": "errNotHtml", "rate-limited": "errRate", "unreachable": "errUnreachable",
  "crawl-unavailable": "errCrawl",
  "repo-not-found": "errRepoNotFound", "repo-rate-limit": "errRepoRate",
  "repo-invalid": "errRepoInvalid", "invalid-domain": "errInvalid",
};

function setProgress(step) {
  const box = $("progress-steps");
  box.hidden = step === null;
  if (step === null) return;
  const order = ["fetch", "check", "plan"];
  box.querySelectorAll("li").forEach((li) => {
    const i = order.indexOf(li.dataset.step);
    li.dataset.state = i < step ? "done" : i === step ? "active" : "todo";
  });
}

// Before/after: remember the last score per URL in this browser only
// (localStorage, never sent anywhere) so a re-check shows the movement.
function rememberScore(report) {
  compareInfo = null;
  if (report.score === null || !report.finalUrl) return;
  const key = `site-health:last:${report.finalUrl}`;
  // Compact summary only, stored in this browser (never sent anywhere):
  // scores + open issue ids/titles, enough for a re-test diff.
  const summary = {
    score: report.score,
    designScore: report.design?.score ?? null,
    securityScore: report.security?.score ?? null,
    securityIncluded: isUnlocked(),
    issueList: [...(report.checks || []), ...(report.design?.checks || []),
      ...(report.security?.checks || [])]
      .filter((c) => c.status === "fail" || c.status === "warn")
      .map((c) => ({ id: c.id, title: c.title })),
    at: Date.now(),
  };
  try {
    const prev = JSON.parse(localStorage.getItem(key) || "null");
    if (prev && typeof prev.score === "number") {
      compareInfo = {
        prev: prev.score, summary: prev,
        date: new Date(prev.at).toLocaleDateString(lang === "zh" ? "zh-TW" : "en"),
      };
    }
    localStorage.setItem(key, JSON.stringify(summary));
    // History trend: append this run (scores only), keep last 20.
    // Migrate the previous single summary as the first point so
    // returning users see a line immediately. This device only.
    const hKey = `site-health:history:${report.finalUrl}`;
    let hist = [];
    try { hist = JSON.parse(localStorage.getItem(hKey) || "[]"); } catch { hist = []; }
    if (!Array.isArray(hist)) hist = [];
    if (!hist.length && prev && typeof prev.score === "number" && prev.at !== summary.at) {
      hist.push({ at: prev.at, score: prev.score, designScore: prev.designScore ?? null, securityScore: prev.securityScore ?? null });
    }
    hist.push({ at: summary.at, score: summary.score, designScore: summary.designScore, securityScore: summary.securityScore });
    localStorage.setItem(hKey, JSON.stringify(hist.slice(-20)));
  } catch { /* private mode etc. — comparison is optional */ }
}

// Score history trend (this device only, never uploaded): SVG line
// for SEO plus a plain table — numbers always readable without colour.
function renderTrend(report) {
  const body = $("trend-body");
  if (!body || !report?.finalUrl) return;
  let hist = [];
  try { hist = JSON.parse(localStorage.getItem(`site-health:history:${report.finalUrl}`) || "[]"); } catch { hist = []; }
  if (!Array.isArray(hist)) hist = [];
  const fmtDate = (at) => new Date(at).toLocaleDateString(lang === "zh" ? "zh-TW" : "en",
    { month: "numeric", day: "numeric" });
  let chart = "";
  if (hist.length >= 2) {
    const W = 360, H = 120, L = 30, R = 14, T = 14, B = 24;
    const x = (i) => L + (i / (hist.length - 1)) * (W - L - R);
    const y = (v) => T + (1 - Math.max(0, Math.min(100, v)) / 100) * (H - T - B);
    const line = (keyName, color, dash) => {
      const pts = hist.map((h, i) => typeof h[keyName] === "number" ? [x(i), y(h[keyName])] : null).filter(Boolean);
      if (pts.length < 2) return "";
      return `<polyline points="${pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="2"${dash ? ` stroke-dasharray="${dash}"` : ""}/>` +
        pts.map(([a, b]) => `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="3" fill="${color}"/>`).join("");
    };
    chart = `<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(I18N[lang].trendTitle)}">
      <line x1="${L}" y1="${y(100)}" x2="${W - R}" y2="${y(100)}" stroke="var(--line)"/>
      <line x1="${L}" y1="${y(50)}" x2="${W - R}" y2="${y(50)}" stroke="var(--line)"/>
      <line x1="${L}" y1="${y(0)}" x2="${W - R}" y2="${y(0)}" stroke="var(--muted)"/>
      <text x="2" y="${y(100) + 4}" font-size="10" fill="var(--muted)">100</text>
      <text x="8" y="${y(0) + 4}" font-size="10" fill="var(--muted)">0</text>
      ${line("score", "var(--signal)")}${line("designScore", "var(--muted)", "4 3")}
      <text x="${L}" y="${H - 6}" font-size="10" fill="var(--muted)">${esc(fmtDate(hist[0].at))}</text>
      <text x="${W - R}" y="${H - 6}" font-size="10" fill="var(--muted)" text-anchor="end">${esc(fmtDate(hist[hist.length - 1].at))}</text>
    </svg>
    <p class="plan-legend"><span>${esc(I18N[lang].trendSeo)} —</span><span>${esc(I18N[lang].trendDesign)} - -</span></p>`;
  }
  const rows = hist.slice().reverse().map((h) =>
    `<div class="check-row"><span>${esc(new Date(h.at).toLocaleString(lang === "zh" ? "zh-TW" : "en", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }))}</span><span class="evidence">${I18N[lang].trendSeo} ${h.score ?? "—"} · ${I18N[lang].trendDesign} ${h.designScore ?? "—"} · ${I18N[lang].trendSecurity} ${h.securityScore ?? "—"}</span></div>`).join("");
  body.innerHTML = `
    <p class="fix-body">${esc(hist.length >= 2 ? I18N[lang].trendNote : I18N[lang].trendOnce + " " + I18N[lang].trendNote)}</p>
    ${chart}${rows}
    ${hist.length ? `<p><button type="button" class="copy-tier-btn" id="trend-clear-btn">${esc(I18N[lang].trendClear)}</button></p>` : ""}`;
  $("trend-clear-btn")?.addEventListener("click", () => {
    try {
      localStorage.removeItem(`site-health:history:${report.finalUrl}`);
      localStorage.removeItem(`site-health:last:${report.finalUrl}`);
    } catch { /* optional */ }
    renderTrend(report);
  });
}

window.addEventListener("beforeprint", () =>
  document.querySelectorAll("details.fold-block").forEach((d) => { d.dataset.wasOpen = d.open ? "1" : ""; d.open = true; }));
window.addEventListener("afterprint", () =>
  document.querySelectorAll("details.fold-block").forEach((d) => { d.open = d.dataset.wasOpen === "1"; }));
$("print-btn").addEventListener("click", () => window.print());
$("crawl-print-btn").addEventListener("click", () => window.print());
$("sample-btn")?.addEventListener("click", () => {
  setCategory("site");
  setMode("single");
  $("url-input").value = "example.com";
  $("audit-form").requestSubmit();
});

const retestLink = (url) =>
  `${location.origin}${location.pathname}?url=${encodeURIComponent(url)}&retest=1`;
$("retest-link-btn")?.addEventListener("click", async () => {
  if (!lastReport) return;
  await navigator.clipboard.writeText(retestLink(lastReport.finalUrl));
  $("retest-link-btn").textContent = I18N[lang].copied;
  setTimeout(() => { $("retest-link-btn").textContent = I18N[lang].retestLinkBtn; }, 2000);
});

$("share-btn").addEventListener("click", async () => {
  if (!lastReport) return;
  const link = `${location.origin}${location.pathname}?url=${encodeURIComponent(lastReport.finalUrl)}`;
  await navigator.clipboard.writeText(link);
  $("share-btn").textContent = I18N[lang].copied;
  setTimeout(() => { $("share-btn").textContent = I18N[lang].shareLink; }, 2000);
});

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function reportMarkdown(r) {
  const lines = [
    `# Site Health Check — ${r.finalUrl}`,
    "",
    `SEO score: ${r.score ?? "—"}/100 (${r.grade}) · Design: ${r.design?.score ?? "—"}/100${r.intent?.mode === "private" ? " · Private/internal mode" : ` · Traffic readiness: ${r.trafficReadiness?.score ?? "—"}/100`}`,
    "",
    "## Dimension scores",
    ...r.dimensions.map((d) => `- ${d[lang]}: ${d.score ?? "—"}/100`),
    "",
    `## ${I18N[lang].top3Title}`,
    ...(r.actionPlan?.top3 || []).map((c, i) =>
      `${i + 1}. [${c.tier}] ${c.title[lang]} — ${evText(c)}\n   ${c.fix[lang]}`),
    "",
    ...(r.growth ? [
      `## ${r.growth.title[lang]}`, "", r.growth.note[lang], "",
      ...r.growth.items.map((it, i) => `${i + 1}. [${lang === "zh" ? "人工" : "manual"}] **${it.title[lang]}** — ${it.body[lang]}`),
      "",
    ] : []),
    `## ${I18N[lang].allChecks}`,
    ...r.checks.map((c) => `- ${icon[c.status]} ${c.title[lang]} — ${evText(c)}`),
    "",
    "Generated by https://audit.taicalc.com (single-page check).",
  ];
  return lines.join("\n");
}

$("download-md-btn").addEventListener("click", () => {
  if (lastReport) download("site-health-report.md", reportMarkdown(lastReport), "text/markdown");
});
$("download-json-btn").addEventListener("click", () => {
  if (lastReport) download("site-health-report.json", JSON.stringify(lastReport, null, 2), "application/json");
});

async function renderAutofix() {
  const can = $("autofix-can"), cant = $("autofix-cant");
  if (!can || !cant) return;
  const { AUTOFIX_CATALOG, MANUAL_ONLY } = await loadEngine();
  can.innerHTML = AUTOFIX_CATALOG.map((c) => `<li>${esc(c[lang])}</li>`).join("");
  cant.innerHTML = MANUAL_ONLY.map((c) => `<li>${esc(c[lang])}</li>`).join("");
}
function autofixCommand() {
  const site = lastReport?.finalUrl || "https://your-site.example";
  return `npx --yes -p github:lalawgwg99/seo-audit-skill autofix . --site-url ${site} --pr`;
}
$("autofix-cmd-btn")?.addEventListener("click", async () => {
  await navigator.clipboard.writeText(autofixCommand());
  $("autofix-cmd-btn").textContent = I18N[lang].copied;
  setTimeout(() => { $("autofix-cmd-btn").textContent = I18N[lang].autofixCmd; }, 2000);
});
$("autofix-pack-btn")?.addEventListener("click", async () => {
  const { AUTOFIX_CATALOG, MANUAL_ONLY } = await loadEngine();
  const site = lastReport?.finalUrl || "";
  const open = (lastReport?.checks || []).filter((c) => c.status === "fail" || c.status === "warn");
  const lines = [
    `# ${I18N[lang].autofixTitle} — ${site}`, "",
    I18N[lang].autofixBody, "",
    "```bash", autofixCommand(), "```", "",
    `## ${I18N[lang].autofixCan}`,
    ...AUTOFIX_CATALOG.map((c) => `- ${c[lang]}`), "",
    `## ${I18N[lang].autofixCant}`,
    ...MANUAL_ONLY.map((c) => `- ${c[lang]}`), "",
    ...(open.length ? ["## Open checks", ...open.map((c) => `- [${c.status}] ${c.title[lang]}`), ""] : []),
    "Dry run first: the CLI prints the diff and writes nothing until you add --apply or --pr.",
  ];
  download("autofix-pack.md", lines.join("\n"), "text/markdown");
});

$("url-input").addEventListener("focus", () => loadEngine(), { once: true });
$("audit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  let url = $("url-input").value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  loadEngine(); // warm the lazy engine while the API runs
  const btn = $("run-btn");
  btn.disabled = true;
  btn.textContent = I18N[lang].running;
  $("status").textContent = "";
  $("error-panel").hidden = true;
  setProgress(0);
  const stepTimer = setTimeout(() => setProgress(1), 1200);
  try {
    if (auditMode === "pk") {
      let urlB = $("url-input-b").value.trim();
      if (!urlB) throw Object.assign(new Error("second url missing"), { code: "invalid-url" });
      if (!/^https?:\/\//i.test(urlB)) urlB = `https://${urlB}`;
      const data = await apiGet(`url=${encodeURIComponent(url)}&pk=${encodeURIComponent(urlB)}`);
      clearTimeout(stepTimer);
      renderPk(data);
      try { history.pushState(null, "", "#audit-complete"); } catch { /* ignore */ }
      return;
    }
    let outcome;
    try { outcome = await auditViaApi(url, auditMode === "crawl" ? 20 : 0); }
    catch (err) {
      if (err.code) throw err; // verdict about the URL, not an outage
      if (auditMode === "crawl") { const e = new Error("crawl unavailable"); e.code = "crawl-unavailable"; throw e; }
      outcome = await auditViaProxy(url);
    }
    clearTimeout(stepTimer);
    setProgress(2);
    if (outcome.report.kind === "site-crawl") {
      renderCrawl(outcome.report);
      try { history.pushState(null, "", "#audit-complete"); } catch { /* file:// etc. */ }
      $("crawl-result").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      return;
    }
    rememberScore(outcome.report);
    render(outcome.report);
    // Analytics marker: Cloudflare Web Analytics counts pageviews, so a
    // completed audit pushes a distinct URL (no audited URL is included)
    // that shows up separately from the landing pageview.
    try { history.pushState(null, "", "#audit-complete"); } catch { /* file:// etc. */ }
    $("result").scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  } catch (err) {
    clearTimeout(stepTimer);
    showError(err.code, err.message);
  } finally {
    setProgress(null);
    btn.disabled = false;
    btn.textContent = I18N[lang].run;
  }
});

// ---- Categories: website / repo / small tools ---------------------
function setCategory(cat) {
  document.body.dataset.cat = cat;
  for (const [id, active] of [["cat-site", cat === "site"], ["cat-repo", cat === "repo"], ["cat-tools", cat === "tools"]]) {
    $(id).classList.toggle("is-active", active);
    $(id).setAttribute("aria-pressed", String(active));
  }
  $("panel-site").hidden = cat !== "site";
  $("panel-repo").hidden = cat !== "repo";
  $("panel-tools").hidden = cat !== "tools";
  if (cat === "tools") initXSim();
  const panel = $(`panel-${cat}`);
  panel.classList.remove("panel-enter");
  void panel.offsetWidth; // restart the fade
  panel.classList.add("panel-enter");
}
// Fix-plan tier groups collapse/expand smoothly (height + fade).
document.addEventListener("click", (e) => {
  const btn = e.target.closest?.(".tier-toggle");
  if (!btn) return;
  const group = btn.closest(".tier-group");
  const collapsed = group.classList.toggle("is-collapsed");
  btn.setAttribute("aria-expanded", String(!collapsed));
});
$("cat-site").addEventListener("click", () => setCategory("site"));
$("cat-repo").addEventListener("click", () => setCategory("repo"));
$("cat-tools").addEventListener("click", () => setCategory("tools"));

async function apiGet(query) {
  let lastErr;
  for (const base of API_ENDPOINTS) {
    try {
      const resp = await fetch(`${base}?${query}`, { signal: AbortSignal.timeout(60000) });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || data?.error) {
        const err = new Error(data?.error || `api ${resp.status}`);
        if (data?.code) err.code = data.code;
        throw err;
      }
      return data;
    } catch (err) { if (err.code) throw err; lastErr = err; }
  }
  throw lastErr || new Error("api unavailable");
}

function extraSection(html) {
  const box = $("extra-result");
  box.innerHTML = html;
  box.hidden = false;
  box.classList.remove("panel-enter");
  void box.offsetWidth;
  box.classList.add("panel-enter");
  animateCounts(box);
  box.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}
const checkRows = (checks) => checks.map((c) => `<div class="check-row">
    <span class="st-${c.status}">${{ pass: "✓", warn: "!", fail: "✗", info: "i" }[c.status] || "i"}</span>
    <span>${esc(c.title[lang])}</span>
    <span class="evidence">${esc(c.evidence[lang])}</span>
  </div>${c.status !== "pass" && c.consequence
    ? `<p class="fix-body">${lang === "zh" ? "不修會怎樣" : "If not fixed"}: ${esc(c.consequence[lang])}</p>` : ""}`).join("");

const hostOf = (u) => { try { return new URL(u).hostname; } catch { return u; } };
function renderPk(r) {
  const cell = (v, side, winner, max) => `<td class="${winner === side ? "win" : ""}">` +
    `<span${typeof v === "number" ? ` data-count="${v}"` : ""}>${v ?? "—"}</span>` +
    (winner === side ? `<span class="pk-win-badge" aria-hidden="true">✓</span>` : "") +
    (typeof v === "number"
      ? `<span class="pk-bar"><span class="pk-fill${winner === side ? " pk-fill-win" : ""}" style="width:${Math.min(100, (v / max) * 100)}%"></span></span>`
      : "") + `</td>`;
  const row = (label, a, b, winner, max = 100) => `<tr><td>${esc(label)}</td>
    ${cell(a, "a", winner, max)}${cell(b, "b", winner, max)}</tr>`;
  extraSection(`<p class="result-mode"><span class="mode-tag">${lang === "zh" ? "雙站 PK" : "Two-site PK"}</span></p>
    <h2>${esc(r.verdict[lang])}</h2>
    <table class="pk-table"><tr><th></th><th class="${r.winner === "a" ? "win" : ""}">A · ${esc(hostOf(r.a.url))}</th><th class="${r.winner === "b" ? "win" : ""}">B · ${esc(hostOf(r.b.url))}</th></tr>
    ${r.rows.map((x) => row(x.label[lang], x.a, x.b, x.winner)).join("")}
    ${row(lang === "zh" ? "三科合計" : "Total", r.a.total, r.b.total, r.winner, 300)}</table>
    ${r.catchUp ? `<p class="fix-body">${lang === "zh" ? "落後那站先補這件" : "Catch-up fix for the trailing site"}: <strong>${esc(r.catchUp.title[lang])}</strong>${r.catchUp.consequence ? ` — ${esc(r.catchUp.consequence[lang])}` : ""}</p>` : ""}
    <p class="secondary-actions"><button id="pk-share-btn" type="button">${lang === "zh" ? "複製 PK 分享連結" : "Copy PK share link"}</button>
    <button id="pk-card-btn" type="button">${lang === "zh" ? "下載分享圖卡" : "Download share card"}</button></p>`);
  $("pk-share-btn").addEventListener("click", async () => {
    const link = `${location.origin}${location.pathname}?url=${encodeURIComponent(r.a.url)}&pk=${encodeURIComponent(r.b.url)}`;
    try { await navigator.clipboard.writeText(link); } catch { /* ignore */ }
    $("pk-share-btn").textContent = lang === "zh" ? "已複製 ✓" : "Copied ✓";
  });
  $("pk-card-btn").addEventListener("click", () => downloadPkCard(r));
}

function downloadPkCard(r) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200; canvas.height = 630;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0c0f0d"; ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = "#9be15d"; ctx.font = "700 34px sans-serif";
  ctx.fillText(lang === "zh" ? "雙站 PK — 網站健檢" : "Two-site PK — Site Health", 60, 80);
  ctx.fillStyle = "#fff"; ctx.font = "700 44px sans-serif";
  const host = (u) => { try { return new URL(u).hostname; } catch { return u; } };
  ctx.fillText(`A ${host(r.a.url)}`, 60, 170);
  ctx.fillText(`B ${host(r.b.url)}`, 60, 400);
  ctx.font = "400 36px sans-serif";
  const line = (s) => `SEO ${s.seo} · ${lang === "zh" ? "設計" : "Design"} ${s.design} · ${lang === "zh" ? "安全" : "Security"} ${s.security}`;
  ctx.fillText(line(r.a.scores), 60, 240);
  ctx.fillText(line(r.b.scores), 60, 470);
  ctx.font = "700 120px sans-serif"; ctx.fillStyle = "#9be15d";
  ctx.fillText(String(r.a.total), 900, 260);
  ctx.fillText(String(r.b.total), 900, 490);
  ctx.fillStyle = "#aaa"; ctx.font = "400 26px sans-serif";
  ctx.fillText("audit.taicalc.com", 60, 580);
  canvas.toBlob((blob) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "site-pk.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
}

$("repo-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("repo-input").value.trim();
  if (!input) return;
  $("error-panel").hidden = true;
  $("status").textContent = I18N[lang].running;
  try {
    const deep = isUnlocked() ? "&deep=1" : "";
    const r = await apiGet(`repo=${encodeURIComponent(input)}${deep}`);
    $("status").textContent = "";
    const plan = ["P0", "P1", "P2"].map((tier) =>
      (r.actionPlan.tiers[tier] || []).length
        ? `<p class="check-group">${tier}</p><ol class="priorities">${r.actionPlan.tiers[tier].map((i) => `<li class="priority-item">
        <p class="fix-head">${esc(i.title[lang])}</p>
        <p class="fix-body">${esc(i.evidence[lang])}</p>
        ${i.consequence ? `<p class="fix-body">${lang === "zh" ? "不修會怎樣" : "If not fixed"}: ${esc(i.consequence[lang])}</p>` : ""}
        <p class="fix-body">${esc(i.fix[lang])}</p>
        <p class="job-tech">${I18N[lang].techEvidence}: ${esc(i.jobId || "")}</p>
        <p class="tier-copy-row"><button type="button" data-copy-repo="${esc(i.jobId || "")}">${lang === "zh" ? "複製這段給 AI" : "Copy this job for your AI"}</button></p>
      </li>`).join("")}</ol>` : "").join("");
    extraSection(`<p class="result-mode"><span class="mode-tag">${lang === "zh" ? "倉庫健檢" : "Repo check"}${r.deep ? (lang === "zh" ? "・深度" : " · deep") : (lang === "zh" ? "・基本" : " · basic")}</span>
      <span class="audited-url">${esc(r.repo.fullName)}</span></p>
      <div class="trio"><div class="trio-item"><span class="trio-label">${lang === "zh" ? "倉庫分數" : "Repo score"}</span>
      <span class="trio-num" data-count="${r.score}">${r.score}</span></div></div>
      <p class="summary-line">${esc(r.repo.description || "")} ★ ${r.repo.stars ?? "—"} · ${esc(r.repo.license || (lang === "zh" ? "無授權" : "no license"))}</p>
      ${r.cache?.stale ? `<p class="fix-body">${lang === "zh"
        ? `GitHub 免費次數暫時用完了，先給你上次的結果（${new Date(r.cache.cachedAt).toLocaleString("zh-TW")} 檢測）。等一下再試會更新，或用 CLI 帶你自己的 GITHUB_TOKEN。`
        : `GitHub's free quota is used up for now, so this is the last result (checked ${new Date(r.cache.cachedAt).toLocaleString("en")}). Try again later for a fresh one, or run the CLI with your own GITHUB_TOKEN.`}</p>` : ""}
      ${checkRows(r.checks)}
      <h2>${lang === "zh" ? "施工單" : "Fix plan"}</h2>${plan}
      <p class="fix-body">${esc(r.boundary[lang])}</p>
      ${r.deep ? "" : `<p class="fix-body">${lang === "zh" ? "深度檢測分享解鎖。" : "Deep check unlocks by sharing."}</p>`}`);
    document.querySelectorAll("[data-copy-repo]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const item = ["P0", "P1", "P2"].flatMap((x) => r.actionPlan.tiers[x])
          .find((i) => i.jobId === btn.dataset.copyRepo);
        if (!item) return;
        const text = `[${item.jobId} ${item.tier}] ${item.title[lang]}\n`
          + `${lang === "zh" ? "證據" : "Evidence"}: ${item.evidence[lang]}\n`
          + `${lang === "zh" ? "不修會怎樣" : "If not fixed"}: ${item.consequence?.[lang] || ""}\n`
          + `${lang === "zh" ? "怎麼改" : "Fix"}: ${item.fix[lang]}\n`
          + `${lang === "zh" ? "改完怎麼驗證" : "Verify"}: ${item.verify[lang]}\n`
          + (lang === "zh" ? `完成後請以編號 ${item.jobId} 回報。` : `Report back using job id ${item.jobId}.`);
        try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
        btn.textContent = lang === "zh" ? "已複製 ✓" : "Copied ✓";
      });
    });
    try { history.pushState(null, "", "#audit-complete"); } catch { /* ignore */ }
  } catch (err) {
    $("status").textContent = "";
    showError(err.code, err.message);
  }
});

$("copy-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { analyzeCopy } = await import("../src/copy-check.js");
  const r = analyzeCopy($("copy-input").value);
  const out = $("copy-out");
  if (!r.count) { out.innerHTML = `<p class="fix-body">${esc(I18N[lang].copyClean)}</p>`; return; }
  out.innerHTML = `<p class="fix-body">${esc(I18N[lang].copyLevel(r.count, I18N[lang].copyLevels[r.level]))}</p>` +
    r.marks.map((m) => `<div class="check-row"><span class="st-warn">!</span><span>${esc(m.match)}</span><span class="evidence">${esc(m.suggestion[lang])}</span></div>`).join("");
});
// ---- X post signal check + weight simulator (pure frontend) -------
// Draft text never leaves the browser. Weights are X's published
// For You weights (see src/x-signals.js for source and sync date).
let xMod = null, xSimReady = false, lastXDraft = null;
const X_SIM_DEFAULTS = { copyLink: 2, quote: 1, reply: 8, dm: 3, follow: 2, retweet: 10, favorite: 60, openLink: 15 };
async function loadX() { if (!xMod) xMod = await import("../src/x-signals.js"); return xMod; }
function renderXDraft(r) {
  const icon = { pass: ["✓", "st-pass"], warn: ["!", "st-warn"], missing: ["✗", "st-fail"], na: ["–", "st-unknown"] };
  const row = (c) => `<div class="check-row"><span class="${icon[c.status][1]}">${icon[c.status][0]}</span><span><strong>${esc(c.title[lang])}</strong> <span class="x-weight">${esc(c.weightLabel)}</span><br>${esc(c.note[lang])}</span></div>`;
  const todo = r.checks.filter((c) => c.status !== "pass");
  const done = r.checks.filter((c) => c.status === "pass");
  $("x-out").innerHTML =
    `<p class="fix-body"><strong>${esc(I18N[lang].xComplete(r.passed, r.applicable))}</strong></p>` +
    todo.map(row).join("") +
    (done.length ? `<details class="fold-block x-passed-fold"><summary>${esc(I18N[lang].xPassedFold(done.length))}</summary>${done.map(row).join("")}</details>` : "");
}
$("x-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { analyzeDraft } = await loadX();
  lastXDraft = analyzeDraft($("x-input").value, { hasMedia: $("x-media").checked });
  renderXDraft(lastXDraft);
});
function renderXSimInputs() {
  const grid = $("x-sim-grid");
  const prev = {};
  grid.querySelectorAll("input[data-x-act]").forEach((i) => { prev[i.dataset.xAct] = i.value; });
  grid.innerHTML = xMod.X_SIM_ACTIONS.map((a) =>
    `<label class="x-sim-row"><span>${esc(I18N[lang].xAct[a])} <span class="x-weight">×${xMod.X_WEIGHTS[a]}</span></span><input type="number" min="0" max="1000" step="1" inputmode="numeric" data-x-act="${a}" value="${esc(prev[a] ?? X_SIM_DEFAULTS[a])}"></label>`).join("");
  grid.querySelectorAll("input[data-x-act]").forEach((i) => i.addEventListener("input", runXSim));
}
function runXSim() {
  if (!xMod) return;
  const counts = {};
  $("x-sim-grid").querySelectorAll("input[data-x-act]").forEach((i) => { counts[i.dataset.xAct] = i.value; });
  const { rows, total } = xMod.simulateWeights(counts);
  const max = Math.max(...rows.map((r) => r.contribution), 0.0001);
  $("x-sim-out").innerHTML = rows.map((r) =>
    `<div class="x-bar-row"><span class="x-bar-label">${esc(I18N[lang].xAct[r.action])}</span><span class="x-bar"><span style="width:${Math.round((r.contribution / max) * 100)}%"></span></span><span class="x-bar-val">${r.contribution.toFixed(3)} (${Math.round(r.share * 100)}%)</span></div>`).join("") +
    `<p class="fix-body">${esc(I18N[lang].xSimTotal(total.toFixed(3)))}</p>`;
}
async function initXSim() {
  if (xSimReady) return;
  await loadX();
  xSimReady = true;
  renderXSimInputs();
  runXSim();
}
$("share-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  let url = $("share-input").value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  $("error-panel").hidden = true;
  try {
    const r = await apiGet(`share=${encodeURIComponent(url)}`);
    const p = r.preview;
    const card = (label, note) => `<div class="share-card">
      <p class="sc-host">${label}</p>
      ${p.image && /^https?:\/\//i.test(p.image) ? `<img src="${esc(p.image)}" alt="">` : ""}
      <p class="sc-title">${esc(p.title || (lang === "zh" ? "（沒有標題）" : "(no title)"))}</p>
      <p class="sc-desc">${esc(p.description || "")}</p>
      <p class="sc-host">${esc(p.host)}</p>
      <p class="fix-body">${esc(note[lang])}</p></div>`;
    extraSection(`<p class="result-mode"><span class="mode-tag">${lang === "zh" ? "分享預覽模擬" : "Share preview"}</span>
      <span class="audited-url">${esc(p.url)}</span></p>
      <div class="share-cards">${r.platforms.map((pl) => card(pl.label, pl.note)).join("")}</div>
      ${r.issues.length ? r.issues.map((i) => `<p class="fix-body"><strong>${esc(i.title[lang])}</strong> — ${esc(i.consequence[lang])} ${esc(i.fix[lang])}</p>`).join("")
        : `<p class="fix-body">${lang === "zh" ? "分享卡沒問題：有圖、有標題、有描述。" : "Share card looks good: image, title and description present."}</p>`}`);
  } catch (err) { showError(err.code, err.message); }
});


$("gen-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const { generateFiles } = await import("../src/file-generator.js");
  const urls = $("gen-urls").value.split(/\r?\n/);
  const r = generateFiles({ siteUrl: $("gen-url").value, urls });
  const out = $("gen-out");
  if (r.error) { out.innerHTML = `<p class="fix-body">${esc(I18N[lang].errInvalid)}</p>`; return; }
  const fileBlock = (name, content) => `<p class="fix-head">${name}
    <button type="button" class="gen-copy" data-gen="${name}">${esc(I18N[lang].genCopy)}</button>
    <button type="button" class="gen-dl" data-gen="${name}">${esc(I18N[lang].genDownload)}</button></p>
    <textarea readonly rows="5" style="width:100%" id="gen-file-${name}">${esc(content)}</textarea>`;
  out.innerHTML = `<p class="fix-body">${esc(I18N[lang].genDone(r.urlCount, r.skipped))}</p>`
    + fileBlock("sitemap.xml", r.sitemap) + fileBlock("robots.txt", r.robots) + fileBlock("llms.txt", r.llms);
  out.querySelectorAll(".gen-copy").forEach((b) => b.addEventListener("click", () =>
    navigator.clipboard?.writeText($(`gen-file-${b.dataset.gen}`).value)));
  out.querySelectorAll(".gen-dl").forEach((b) => b.addEventListener("click", () => {
    const blob = new Blob([$(`gen-file-${b.dataset.gen}`).value], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = b.dataset.gen; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }));
});

$("badge-btn").addEventListener("click", () => {
  const out = $("badge-out");
  if (!lastReport || lastReport.score === null) {
    out.innerHTML = `<p class="fix-body">${lang === "zh" ? "先做一次網站健檢，再回來做徽章。" : "Run a website check first, then make the badge."}</p>`;
    return;
  }
  const date = new Date().toISOString().slice(0, 10);
  const score = lastReport.score;
  const label = lang === "zh" ? "網站健檢" : "Site health";
  const right = `${score} / 100 · ${date}`;
  const lw = Math.round(16 + [...label].length * 13);
  const rw = Math.round(16 + right.length * 7.2);
  const color = score >= 80 ? "#146C6E" : score >= 50 ? "#96560A" : "#C84319";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + rw}" height="24" role="img" aria-label="${label} ${right}"><rect width="${lw}" height="24" fill="#333"/><rect x="${lw}" width="${rw}" height="24" fill="${color}"/><text x="${lw / 2}" y="16" fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${label}</text><text x="${lw + rw / 2}" y="16" fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${right}</text></svg>`;
  const reportUrl = `${location.origin}${location.pathname}?url=${encodeURIComponent(lastReport.finalUrl || "")}`;
  const embed = `<a href="${reportUrl}"><img src="data:image/svg+xml;utf8,${encodeURIComponent(svg)}" alt="${label} ${score}/100"></a>`;
  out.innerHTML = `<p>${svg}</p>
    <p class="fix-body">${lang === "zh" ? `靜態徽章（${date} 分數，不會自己更新）。複製貼到你的網站：` : `Static badge (${date} score, never self-updates). Copy this embed code:`}</p>
    <textarea readonly rows="4" style="width:100%">${esc(embed)}</textarea>`;
});

for (const id of ["retest-btn", "crawl-retest-btn"]) {
  $(id)?.addEventListener("click", () => {
    const open = document.body.classList.toggle("retest-open");
    if (open) $("url-input").focus();
  });
}
applyLang();
const presetParams = new URLSearchParams(location.search);
const presetCat = presetParams.get("cat");
if (["repo", "tools"].includes(presetCat)) setCategory(presetCat);
const preset = presetParams.get("url");
if (preset && presetParams.get("pk")) {
  $("url-input").value = preset;
  $("url-input-b").value = presetParams.get("pk");
  setMode("pk");
  $("pk-row").hidden = false;
  $("pk-hint").hidden = false;
  $("audit-form").requestSubmit();
} else if (preset) {
  $("url-input").value = preset;
  if (presetParams.get("crawl") && !isUnlocked()) {
    $("audit-form").requestSubmit(); // basic first; unlock shows after the score
  } else {
    if (presetParams.get("crawl")) setMode("crawl");
    $("audit-form").requestSubmit();
  }
}
