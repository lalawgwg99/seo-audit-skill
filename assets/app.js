import { analyze, gradeLabel } from "../src/audit-core.js";
import { enrichReport, mergeRenderedMetrics } from "../src/health.js";
import { RECOMMENDATIONS, CONTACT_EMAIL } from "./config.js";
import { consequenceFor } from "../src/consequences.js";
import { analyzeCopy } from "../src/copy-check.js";

const I18N = {
  en: {
    kicker: "FREE WEBSITE HEALTH CHECK", h1: "Paste a URL. See what to fix first.",
    lede: "Free, no sign-up. You get SEO, design and security scores, what to fix first, and evidence for each item. The design score is estimated from code, not by opening the page.",
    urlLabel: "Website URL", run: "Run audit", running: "Auditing…",
    hint: "Nothing you paste is stored.",
    copy: "Copy report", copied: "Copied ✓", fixPrompt: "Copy fix spec pack", dims: "Dimension scores", fixFirst: "Fix first",
    allPass: "Nothing to fix in this check set. Keep publishing.",
    recTitle: "Tools that help with the gaps above",
    disclosure: "Plainly: links below may earn us a commission if you buy. You pay the same. Scores never change for commission.",
    allChecks: "All checks", ctaTitle: "Want every page checked?",
    ctaBody: "The web sample covers 20 pages. The free local CLI crawls every page: node bin/seo-audit.mjs <url> --crawl. It is open source on GitHub.",
    ctaBtn: "Get the free CLI on GitHub", howTitle: "How the score works: what each part counts for",
    howBody: "How it adds up: each check earns full points for a pass, half for a warning, zero for a fail. Each of the five parts is converted to a percentage, then weighted by the shares above. Fatal problems cap the total. Noindex or an HTTP 4xx/5xx error caps at 30, blocking Googlebot at 35, no HTTPS at 50, a near-empty shell page at 60. Anything we cannot measure is left out — it neither earns nor loses points, and is labelled as such. 26 scored checks (+2 info-only); the same engine runs in the open-source CLI and agent skill on GitHub.",
    footer: "Open source (MIT). Scores are a diagnostic, not a ranking guarantee.",
    missTitle: "What site owners usually miss",
    missBody: "Common misses: a title written for the owner, no search summary (meta description) so Google invents one, share links with no preview image, a sitemap never given to Google, images with no alt text. None need a rebuild; most take minutes. Fix the top three, then check again.",
    sampleTitle: "Example result", sampleLocked: "Share to unlock",
    sampleFix1: "No structured data (JSON-LD) — search engines cannot tell what this page is.",
    sampleFix2: "No canonical link — the same page may be counted twice.",
    sampleNote: "Real check of example.com. Security shows after sharing, same as your own result.",
    sampleBtn: "See the full example report",
    getTitle: "What you get after the check",
    get1: "Three scores", get1Sub: "SEO, design and security, each out of 100. See at a glance which part drags you down.",
    get2: "A fix list, in order", get2Sub: "P0 most urgent, P2 when free. Every item shows the evidence we found.",
    get3: "A fix spec for your AI", get3Sub: "One click copies it. Paste it to your AI and it fixes item by item.",
    devDocs: "Developer docs (API, CLI, agent skill)",
    flow1: "Paste a URL", flow1Sub: "Any public page",
    flow2: "We check it", flow2Sub: "SEO, design, site type",
    flow3: "Fix these three first", flow3Sub: "P0/P1/P2, with evidence",
    flow4: "Copy the fix spec", flow4Sub: "Paste it to your AI to fix",
    chartDesign: "Design", chartTraffic: "Visitor readiness",
    chartPlan: "Fix plan by urgency", chartItems: "items",
    verdictTitle: "Verdict", importTitle: "Deep render (390px / 1440px)",
    importNote: "Run node bin/design-deep.mjs <url> with your local Chrome, then import metrics.json here to merge real rendered measurements into this report.",
    importBtn: "Import metrics.json", importOk: "Rendered measurements merged ✓",
    importErr: "That file is not a design-deep metrics.json.",
    top3Title: "Fix these three first",
    planTitle: "Everything to fix (P0 most urgent · P1 next · P2 when free)",
    designTitle: "Design signals",
    styleToggle: "Style check (less-box / anti-template) — shown separately, never in the hard score",
    moneyTitle: "Ways to earn", trafficTitle: "Can the site handle visitors? (not traffic numbers)",
    trafficNote: "Without your GA/Search Console permission nobody can see your real traffic, so we never guess it. This checks whether the site can receive and measure traffic.",
    effort: (h) => `~${h}h`, verifyLabel: "Verify", placementLabel: "Placement", warningLabel: "Watch out",
    gatePass: "Ready to earn. Still be careful where ads and affiliate links go.",
    gateFail: "Not yet. Fix the basics below before adding ads or affiliate links.",
    siteTypeLabel: "Site type", designScoreLabel: "Design score",
    designStaticNote: "Static estimate from HTML/CSS declarations — the page was not rendered. Import deep-render metrics for measured values.",
    designRenderedNote: "Includes real rendered measurements from headless Chrome (390px + 1440px) plus static signals.",
    fetching: "Fetching the page…", error: "Could not fetch that URL. Check it is public and try again.",
    proxyNote: "Fetched through a public CORS proxy (static hosting has no backend), so load time and redirect count could not be measured and were excluded from scoring.",
    apiNote: "Fetched directly by the audit backend.",
    unknownNote: (n) => `${n} check(s) could not be verified and were excluded from scoring.`,
    exampleBtn: "No site handy? See an example report (example.com)",
    stepFetch: "Fetching the page", stepCheck: "Running the checks", stepPlan: "Sorting what to fix first",
    shareLink: "Copy result link", downloadMd: "Download report (Markdown)", downloadJson: "Download data (JSON)",
    feedback: "Feedback",
    dimCrawl: "Crawlable & indexable", dimStructure: "Page structure & content",
    dimPerf: "Performance & mobile", dimTrust: "Structured data & trust", dimAi: "AI search & social readiness",
    dimWeight: (w) => `${w}% of the total`, dimLost: (x) => `losing ${x} pts`,
    contribNote: "The pie is the full 100 points: each slice is how much that part counts for. The list shows what you scored in each part and how many points it cost you.", pieCenter: "points total",
    perfNote: "About the performance dimension: it looks at HTML fetch time, HTML size, mixed content and the viewport tag. It does not measure real-user experience metrics such as LCP or CLS — pair this check with PageSpeed Insights for those numbers.",
    moneyDisclosure: "This report has none of our own affiliate links. The earning ideas below come from your page, with reasons. If affiliate recommendations ever appear they will be labelled; scores never change for commission.",
    compareLine: (prev, now, date) => `Last time (${date}): ${prev} → this time: ${now}`,
    notFoundNote: "This URL returned 404 (page not found), so the score is capped at 30. Check the address, or audit a page that exists.",
    errInvalid: "That does not look like a valid URL. Check for typos and try again, e.g. example.com.",
    errBlocked: "That address cannot be audited here (local, private or non-web addresses are blocked for safety). Paste a public website URL.",
    errTimeout: "The site took too long to respond (over 12 seconds), so the audit stopped. Try again, or check whether the site is up.",
    errNotHtml: "That link points to a file (PDF, image or download), not a web page. Paste the address of a web page instead.",
    errRate: "Too many audits from this address. Wait a minute and try again.",
    errUnreachable: "Could not reach that site — the address may be wrong or the site may be down. Check it opens in your browser, then try again.",
    modeSingle: "Single page", modeCrawl: "Whole-site sample (20 pages)", modePk: "Two-site PK",
    catSite: "Website check", catRepo: "Repo check", catTools: "Small tools",
    pkHint: "Enter two sites: side-by-side scores, who wins where, and the one fix that closes the gap.",
    repoLede: "Paste a GitHub repo: README, license, CI/tests and promotion signals, with a fix list.",
    repoHint: "Basic check is free. Deep check (full file tree, secret filenames, README links) unlocks by sharing, same as the website deep check.",
    toolCopyName: "AI-flavoured copy check",
    toolCopyDesc: "Paste your text. We mark empty buzzwords, slogans and over-long sentences, with a plain fix for each. It runs in your browser — text is never sent anywhere. It does not judge who wrote it.",
    copyClean: "No marks. This reads plain and direct.",
    copyLevel: (n, level) => `${n} mark(s) — flavour level: ${level}. This counts writing patterns only; it is not a judgement of who wrote it.`,
    copyLevels: { clean: "clean", light: "light", medium: "medium", heavy: "heavy" },
    toolShareName: "Share preview", toolShareDesc: "Paste a URL, see its LINE / Facebook / X share card and what to fix.",
    toolEmailName: "Email health", toolEmailDesc: "Enter a domain, check SPF / DKIM / DMARC / MX so mail is not spoofed or spam-foldered.",
    toolBadgeName: "Health badge", toolBadgeDesc: "After a website check, get an embeddable score badge (dated, static — never pretends to be live).",
    toolBadgeBtn: "Make badge from last check", toolRun: "Check",
    toolTrackName: "Weekly tracking",
    toolTrackDesc: "Leave an email: we re-check your site weekly and mail score changes, new P0s and lost security headers. Confirm link first, one-click unsubscribe, max 5 URLs per email.",
    toolTrackBtn: "Track weekly",
    toolTrackPrivacy: "We store only your email, the tracked URL and last scores. Nothing is sent until you click the confirm link; unsubscribe deletes everything immediately.",
    toolApiName: "Public API", toolApiDesc: "Call the checks from your own code: parameters, responses, rate limits, examples.",
    toolApiLink: "Read the API docs",
    devZone: "For developers",
    toolDevName: "Webhook, MCP, GitHub Actions",
    toolDevDesc: "Send results to Slack or your own endpoint (webhook), let an AI call the checks (MCP server), or re-check weekly in CI and open an issue when the score drops (GitHub Actions template). All in the open-source repo.",
    toolDevLink: "See how, in the API docs",
    unlockAfterBasic: "Run the basic check first. After you see the score, the whole-site deep check unlocks by sharing.",
    chartSecurity: "Security", securityTitle: "Security check (public info only)",
    securityBoundary: "We only read what the site shows publicly: security headers, page HTML, and whether common sensitive files exist. This is not a hacker test (penetration test); finding nothing does not mean there are no holes.",
    crawlWorstTitle: "Lowest-scoring pages in the sample", crawlIssuesTitle: "Most common issues",
    crawlPlanTitle: "Whole-site fix plan (deduped)", crawlPagesTitle: "Sampled pages",
    crawlAvg: (avg, audited, total) => `Average of ${audited} sampled pages (of ${total} discovered)`,
    affectedPages: (n) => `affects ${n} page(s)`,
    errCrawl: "Whole-site sampling needs the audit backend, which did not respond. Try again, or run the local CLI with --crawl.",
    unlockTitle: "Share with a friend to unlock the deep check, free",
    unlockBody: "Share it with a friend who runs a site — tap share or copy the link to unlock. No sign-up, no verification, stays unlocked on this device.",
    unlockShare: "Share and unlock", unlocked: "Deep check unlocked ✓",
    securityLocked: "Share with a friend to unlock the security check, free — it stays unlocked on this device.",
    shareText: "Free website health check: paste a URL, see your SEO score and what to fix first.",
    scoreSeo: "SEO", scoreDesign: "Design", scoreSecurity: "Security",
    scoreSeoAvg: "SEO (average)", scoreDesignAvg: "Design (average)",
    lockedShort: "locked",
    resultModeSingle: "This result: single-page check",
    resultModeCrawl: "This result: whole-site sample (20 pages)",
    scopeTitle: "Scope and limits of this check",
    scopeTagsSingle: "Single page · passive security check · design is a static estimate",
    scopeTagsCrawl: (n, total) => `Sampled ${n} of ${total} pages · passive security check · design is a static estimate`,
    p0Title: "P0 — fix these first",
    p0None: "No P0 issues. Start with the three items below.",
    summarySingle: (seo, design, security, p0) =>
      `SEO ${seo}, design ${design}, security ${security}. ` +
      (p0 ? `${p0} P0 item(s) to fix first — listed below.` : "No P0 items; start with the three fixes below."),
    summaryCrawl: (avg, min, p0) =>
      `Sampled pages average ${avg}, lowest ${min}. ` +
      (p0 ? `${p0} P0 item(s) across the site — listed below.` : "No P0 items across the sampled pages."),
    securityShort: "Passive check of public responses only — not a penetration test. Details under “Scope and limits” below.",
    deepCtaTitle: "Want the whole site, not just this page?",
    deepCtaBody: "Share the link with a friend who runs a site to unlock the deep check free: a 20-page whole-site sample plus the security check. No sign-up, no verification.",
    deepCtaBtn: "Share and unlock the deep check",
    worstNote: "Every sampled page scored high — these are simply the relatively lowest ones, not problem pages.",
    matrixTitle: "Which fix pays off first (chart)",
    matrixNote: "Each dot is one job (J01, J02…). Higher = bigger impact, further right = more hours (estimated). Top-left jobs pay off fastest.",
    quadFirst: "Do first", quadPlan: "Schedule", quadLater: "When free", quadLast: "Last",
    axisEffort: "Effort (estimated hours) →", axisImpact: "Impact ↑",
    templateTitle: "Template groups — fix once, repair many pages",
    siteAnalysisTitle: "Whole-site findings",
    siteTypeChecksTitle: "Checks for this kind of site",
    templatePages: (n) => `${n} sampled pages share this pattern`,
    printBtn: "Print / save PDF for client", printTitle: "Website health report",
    printMeta: (url, date) => `${url} · ${date} · Free check: seo-audit-skill.pages.dev`,
    diffTitle: (date) => `Compared with last time (${date}) — stored only on this device`,
    diffFixed: "Fixed since last time", diffNew: "New issues", diffStill: "Still open",
    diffNone: "none",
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
    errRepoNotFound: "That repository was not found — it may not exist or may be private.",
    errRepoNotFoundNext: ["Check the owner/repo spelling", "Private repos cannot be checked here; run the CLI with your own GITHUB_TOKEN"],
    errRepoRate: "GitHub's free API quota is used up for now (60 requests/hour without sign-in).",
    errRepoRateNext: ["Wait a while and try again", "Or run the CLI with your own GITHUB_TOKEN for a higher limit"],
    errRepoInvalid: "Enter owner/repo or a github.com address.",
    errRepoInvalidNext: ["Example: facebook/react", "Or paste the full github.com address"],
  },
  zh: {
    kicker: "免費網站健檢", h1: "貼上網址，看出網站哪裡該先修",
    lede: "免費、不用註冊。給你 SEO、設計、安全三科分數、先修哪幾件，每件附證據。設計分是看程式碼估的，不是真的打開頁面量。",
    urlLabel: "網站網址", run: "立即健檢", running: "檢測中…",
    hint: "你貼的網址不會被存下來。",
    copy: "複製報告", copied: "已複製 ✓", fixPrompt: "複製改碼規格包", dims: "各維度分數", fixFirst: "優先修復",
    allPass: "這組檢查沒有要修的，繼續發內容吧。",
    recTitle: "能補上上面缺口的工具",
    disclosure: "先說清楚：下面連結你點了買東西，我們可能拿到佣金，你付的錢不變。分數不會因為佣金改變。",
    allChecks: "全部檢查", ctaTitle: "想每一頁都檢測？",
    ctaBody: "網頁版抽樣看 20 頁。想看每一頁，用免費的本機工具（CLI，在你電腦跑的程式）：node bin/seo-audit.mjs <網址> --crawl，開源在 GitHub。",
    ctaBtn: "到 GitHub 拿免費 CLI", howTitle: "分數怎麼算：五個面向各佔多少",
    howBody: "算法很簡單：每項檢查通過拿滿分、警告拿一半、不通過零分；五個面向各自換算成百分，再依上圖佔比加權，就是總分。致命問題會封頂，其他再好也沒用：noindex 或 HTTP 4xx/5xx 上限 30 分、擋住 Googlebot 上限 35 分、沒有 HTTPS 上限 50 分、內容幾乎是空殼的頁面上限 60 分。量不到的項目不計分也不扣分，會明寫標示。共 26 項計分檢查（另 2 項僅供參考），同一個引擎也跑在 GitHub 上的開源 CLI 與 agent skill。",
    footer: "開源（MIT）。分數是診斷，不是排名保證。",
    missTitle: "網站主最常漏掉的東西",
    missBody: "常見的漏：標題寫給自己看、搜尋摘要（meta description）沒寫讓 Google 亂湊、分享連結沒預覽圖、網站地圖（sitemap）沒交給 Google、圖片沒寫說明文字（alt）。都不用重做網站，多半幾分鐘修好。先修前三件，再測一次。",
    sampleTitle: "範例結果", sampleLocked: "分享後看",
    sampleFix1: "沒有結構化資料（JSON-LD），搜尋引擎看不懂這頁是什麼。",
    sampleFix2: "沒有標準網址（canonical），同一頁可能被算兩次。",
    sampleNote: "這是 example.com 的真實檢測。安全分分享後才看，和你自己的結果同一套。",
    sampleBtn: "看完整範例報告",
    getTitle: "測完你會拿到這三樣",
    get1: "三科分數", get1Sub: "SEO、設計、安全各 100 分，哪一科拖後腿一眼看到。",
    get2: "照順序排的施工單", get2Sub: "P0 最急、P2 有空再修。每件都附我們查到的證據。",
    get3: "給 AI 的改碼規格", get3Sub: "一鍵複製，貼給你的 AI，它照著一件件修。",
    devDocs: "開發者文件（API、CLI、agent skill）",
    flow1: "貼上網址", flow1Sub: "任何公開頁面",
    flow2: "我們檢查", flow2Sub: "SEO、設計、站型",
    flow3: "先改這三件", flow3Sub: "P0/P1/P2，附證據",
    flow4: "複製改碼規格", flow4Sub: "貼給你的 AI 照著修",
    chartDesign: "設計", chartTraffic: "接客能力",
    chartPlan: "施工單分佈（依急迫）", chartItems: "件",
    verdictTitle: "結論", importTitle: "深度渲染（390px / 1440px）",
    importNote: "用你電腦的 Chrome 跑 node bin/design-deep.mjs <網址>，再把 metrics.json 匯入這裡，報告就會合併真實渲染量測。",
    importBtn: "匯入 metrics.json", importOk: "已合併渲染量測 ✓",
    importErr: "這個檔案不是 design-deep 的 metrics.json。",
    top3Title: "先改這三件",
    planTitle: "全部要修的清單（P0 最急 · P1 次之 · P2 有空再修）",
    designTitle: "設計檢查",
    styleToggle: "風格檢核（少框／去模板味）— 分開呈現，不進硬分數",
    moneyTitle: "怎麼賺錢", trafficTitle: "客人來了接不接得住（不是流量數字）",
    trafficNote: "你沒授權 GA／Search Console，我們看不到你真正的訪客數，也不猜。這裡只查：客人來了，網站接不接得住、算不算得出人數。",
    effort: (h) => `約 ${h} 小時`, verifyLabel: "改完怎麼驗", placementLabel: "放哪裡", warningLabel: "注意",
    gatePass: "可以開始賺錢了。廣告和分潤連結放哪裡，還是要小心。",
    gateFail: "先別急著賺錢。把下面幾件補好，再掛廣告或分潤連結。",
    siteTypeLabel: "站型", designScoreLabel: "設計分數",
    designStaticNote: "這是讀 HTML/CSS 宣告的靜態估計，沒有真的渲染頁面。匯入深度渲染量測才有實測值。",
    designRenderedNote: "已包含 headless Chrome 在 390px 與 1440px 的真實渲染量測，加上靜態訊號。",
    fetching: "正在抓取頁面…", error: "抓不到這個網址，確認它是公開網站再試一次。",
    proxyNote: "經公開 CORS 代理抓取（靜態託管沒有後端），載入時間與重導向次數無法量測，已排除計分。",
    apiNote: "由審查後端直接抓取。",
    unknownNote: (n) => `${n} 項檢查無法驗證，已排除計分。`,
    exampleBtn: "手邊沒網站？先看範例報告（example.com）",
    stepFetch: "抓取頁面", stepCheck: "逐項檢查", stepPlan: "整理先改哪幾件",
    shareLink: "複製結果連結", downloadMd: "下載報告（Markdown）", downloadJson: "下載資料（JSON）",
    feedback: "意見回饋",
    dimCrawl: "可抓取與可索引", dimStructure: "頁面結構與內容",
    dimPerf: "效能與行動體驗", dimTrust: "結構化資料與信任", dimAi: "AI 搜尋與社群就緒",
    dimWeight: (w) => `佔總分 ${w}%`, dimLost: (x) => `少拿 ${x} 分`,
    contribNote: "圓餅就是完整的 100 分：每一片是該面向佔多少。下面列出每個面向拿到幾分、少拿了幾分。", pieCenter: "總分",
    perfNote: "效能這一項看：頁面抓多久、多大、有沒有混用不安全的 http 資源、手機版面設定對不對。它不量真人打開頁面的速度（LCP、CLS），那個請看 PageSpeed Insights。",
    moneyDisclosure: "這份報告沒有我們自己的推廣連結。下面「怎麼賺錢」是看你的頁面給的建議，附理由。之後若有帶推廣連結的推薦，會寫清楚；分數不會因為佣金改變。",
    compareLine: (prev, now, date) => `上次（${date}）：${prev} 分 → 這次：${now} 分`,
    notFoundNote: "這個網址回 404（找不到頁面），所以分數封頂 30。確認網址有沒有打錯，或改檢測一個存在的頁面。",
    errInvalid: "這看起來不像正確的網址，檢查一下有沒有打錯再試，例如 example.com。",
    errBlocked: "這個位址不能在這裡檢測（本機、內網或非網頁位址為了安全會擋下）。請貼公開網站的網址。",
    errTimeout: "網站回應太久（超過 12 秒），檢測先停了。稍後再試，或確認網站是不是掛了。",
    errNotHtml: "這個連結是檔案（PDF、圖片或下載檔），不是網頁。請改貼網頁的網址。",
    errRate: "這個位址檢測太頻繁了，等一分鐘再試。",
    errUnreachable: "連不到這個網站——網址可能打錯，或網站目前掛了。先確認瀏覽器打得開，再試一次。",
    modeSingle: "單頁檢測", modeCrawl: "全站抽樣（20 頁）", modePk: "雙站 PK",
    catSite: "網站健檢", catRepo: "倉庫健檢", catTools: "小工具",
    pkHint: "輸入兩個網站：並排比三科分數、誰贏在哪、先補哪件能追上。",
    repoLede: "貼 GitHub 倉庫網址。看說明文件（README）、授權、有沒有自動測試（CI），附要修的清單。",
    repoHint: "基本檢測免費。深度檢測（完整檔案樹、疑似密鑰檔名、README 連結）分享解鎖，和網站深度檢測同一套。",
    toolCopyName: "AI 味文案檢查",
    toolCopyDesc: "貼上你的文字。我們標出空話、口號和太長的句子，每處給白話改法。在你的瀏覽器裡算，文字不送出。不判斷是不是 AI 寫的。",
    copyClean: "沒有標記。這段文字讀起來直接、白話。",
    copyLevel: (n, level) => `共 ${n} 處標記，AI 味濃度：${level}。這只算寫法標記數，不是判斷作者是誰。`,
    copyLevels: { clean: "乾淨", light: "輕", medium: "中", heavy: "重" },
    toolShareName: "分享預覽模擬", toolShareDesc: "貼網址，看它在 LINE／Facebook／X 分享時的預覽卡，以及要修什麼。",
    toolEmailName: "網域信件健康", toolEmailDesc: "輸入網域，查信件防偽設定（SPF／DKIM／DMARC／MX）。沒設好，信容易被冒名或進垃圾桶。",
    toolBadgeName: "健檢徽章", toolBadgeDesc: "網站健檢後，產生可嵌入的分數徽章（標日期、靜態，不假裝即時）。",
    toolBadgeBtn: "用上次檢測做徽章", toolRun: "檢查",
    toolTrackName: "每週追蹤",
    toolTrackDesc: "留信箱：每週自動重測你的網站，分數變化、新 P0、安全標頭消失就寄信通知。先點確認信、一鍵退訂、每信箱最多 5 個網址。",
    toolTrackBtn: "開始追蹤",
    toolTrackPrivacy: "只存你的信箱、追蹤網址和上次分數。點確認連結前什麼都不寄；退訂立刻全部刪除。",
    toolApiName: "公開 API", toolApiDesc: "用你自己的程式呼叫檢測：參數、回應、限流、範例。",
    toolApiLink: "看 API 說明",
    devZone: "給開發者",
    toolDevName: "Webhook、MCP、GitHub Actions",
    toolDevDesc: "結果送到 Slack 或自己的端點（Webhook）、讓 AI 呼叫檢測（MCP server）、每週在 CI 重測、分數掉了自動開 issue（GitHub Actions 範本）。都在開源倉庫裡。",
    toolDevLink: "作法看 API 文件",
    unlockAfterBasic: "先做一次基本檢測。看到分數之後，全站深度檢測分享就能解鎖。",
    chartSecurity: "安全", securityTitle: "安全檢查（只看公開資訊）",
    securityBoundary: "我們只看網站公開的回應：安全標頭、頁面內容、常見敏感檔案在不在。這不是駭客測試（滲透測試）；沒查出問題，不代表一定沒漏洞。",
    crawlWorstTitle: "抽樣中相對最低的頁面", crawlIssuesTitle: "最常見的問題",
    crawlPlanTitle: "全站施工單（合併去重）", crawlPagesTitle: "抽樣頁面清單",
    crawlAvg: (avg, audited, total) => `${audited} 頁抽樣平均（共發現 ${total} 頁）`,
    affectedPages: (n) => `影響 ${n} 頁`,
    errCrawl: "全站抽樣需要檢測後端，後端沒有回應。稍後再試，或用本機 CLI 的 --crawl。",
    unlockTitle: "分享給朋友，免費解鎖深度檢測",
    unlockBody: "分享給也在做網站的朋友，按分享或複製連結就解鎖。不登入、不驗證，這台裝置之後一直可用。",
    unlockShare: "分享並解鎖", unlocked: "深度檢測已解鎖 ✓",
    securityLocked: "分享給朋友，免費解鎖安全檢查——解鎖後這台裝置一直可用。",
    shareText: "免費網站健檢：貼上網址，馬上看 SEO 分數和先改哪裡最有用。",
    scoreSeo: "SEO", scoreDesign: "設計", scoreSecurity: "安全",
    scoreSeoAvg: "SEO（平均）", scoreDesignAvg: "設計（平均）",
    lockedShort: "未解鎖",
    resultModeSingle: "本次結果：單頁檢測",
    resultModeCrawl: "本次結果：全站抽樣（20 頁）",
    scopeTitle: "檢測範圍與限制",
    scopeTagsSingle: "單頁檢測・被動安全檢查・設計為靜態估計",
    scopeTagsCrawl: (n, total) => `抽樣 ${n}/${total} 頁・被動安全檢查・設計為靜態估計`,
    p0Title: "P0 — 先修這些",
    p0None: "沒有 P0 問題，先看下面三件。",
    summarySingle: (seo, design, security, p0) =>
      `SEO ${seo} 分、設計 ${design} 分、安全 ${security}。` +
      (p0 ? `有 ${p0} 件 P0 要先修，列在下面。` : "沒有 P0，先從下面三件開始。"),
    summaryCrawl: (avg, min, p0) =>
      `抽樣頁面平均 ${avg} 分、最低 ${min} 分。` +
      (p0 ? `全站有 ${p0} 件 P0，列在下面。` : "抽樣頁面沒有 P0 問題。"),
    securityShort: "只被動看公開回應，不等於滲透測試。細節在下方「檢測範圍與限制」。",
    deepCtaTitle: "想一次看全站，不只這一頁？",
    deepCtaBody: "把連結分享給也在做網站的朋友，就能免費解鎖深度檢測：全站抽樣 20 頁＋安全檢查。不登入、不驗證。",
    deepCtaBtn: "分享連結，免費解鎖深度檢測",
    worstNote: "抽樣頁面分數都很高——這幾頁只是相對最低，不是問題頁面。",
    matrixTitle: "先修哪個最划算（圖）",
    matrixNote: "每個點是一件工作（J01、J02…）。越上面影響越大，越右邊工時越久（估計）。左上角的最划算，先做。",
    quadFirst: "先做", quadPlan: "排時間做", quadLater: "有空再做", quadLast: "最後再說",
    axisEffort: "工時（估計小時）→", axisImpact: "影響 ↑",
    templateTitle: "同版型分組 — 改一處修好多頁",
    siteAnalysisTitle: "全站發現",
    siteTypeChecksTitle: "這種站專屬的檢查",
    templatePages: (n) => `${n} 頁抽樣共用這個網址模式`,
    printBtn: "列印 / 存 PDF 寄客戶", printTitle: "網站健檢報告",
    printMeta: (url, date) => `${url} · ${date} · 免費健檢：seo-audit-skill.pages.dev`,
    diffTitle: (date) => `和上次比較（${date}）— 只存在這台裝置`,
    diffFixed: "已修好", diffNew: "新出現", diffStill: "仍存在",
    diffNone: "無",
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
    errRepoNotFound: "找不到這個倉庫——可能不存在，或是私人倉庫。",
    errRepoNotFoundNext: ["檢查 owner/repo 有沒有打錯", "私人倉庫不能在這裡檢測；改用 CLI 帶你自己的 GITHUB_TOKEN"],
    errRepoRate: "GitHub 免費 API 次數暫時用完了（未登入每小時 60 次）。",
    errRepoRateNext: ["等一下再試", "或用 CLI 帶你自己的 GITHUB_TOKEN，額度比較高"],
    errRepoInvalid: "請輸入 owner/repo 或 github.com 網址。",
    errRepoInvalidNext: ["例如 facebook/react", "或直接貼完整的 github.com 網址"],
  },
};

let lang = (navigator.language || "en").toLowerCase().startsWith("zh") ? "zh" : "en";
let lastReport = null;
let lastCrawl = null;
let auditMode = "single"; // "single" | "crawl"
let compareInfo = null; // { prev, date } from localStorage, set once per audit
const $ = (id) => document.getElementById(id);

function applyLang() {
  document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (I18N[lang][key]) el.textContent = I18N[lang][key];
  });
  $("lang-toggle").textContent = lang === "zh" ? "EN" : "繁中";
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
  const shareData = {
    title: "Site Health Check",
    text: I18N[lang].shareText,
    url: "https://seo-audit-skill.pages.dev/",
  };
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
    if (lastReport?.finalUrl) $("url-input").value = lastReport.finalUrl;
    if ($("url-input").value.trim()) $("audit-form").requestSubmit();
  }
});
$("mode-single").addEventListener("click", () => { setMode("single"); $("pk-row").hidden = true; $("pk-hint").hidden = true; });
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
const API_ENDPOINTS = ["/api/audit", "https://seo-audit-skill.pages.dev/api/audit"];

async function auditViaApi(url, crawlPages = 0) {
  let lastErr;
  for (const base of API_ENDPOINTS) {
    try {
      const resp = await fetch(`${base}?url=${encodeURIComponent(url)}${crawlPages ? `&crawl=${crawlPages}` : ""}`, { signal: AbortSignal.timeout(crawlPages ? 60000 : 30000) });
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
  const base = analyze(page.html, {
    url, finalUrl: page.finalUrl, status: page.status ?? undefined,
    robotsTxt, sitemap, llmsTxt, viaProxy: true,
  });
  return { report: enrichReport(base, page.html), viaProxy: true };
}

const icon = { pass: "✓", warn: "!", fail: "✗", unknown: "?" };
// Evidence may be a plain string (SEO checks) or { en, zh } (design and
// traffic checks). Pick the current language; fall back to the string.
const evText = (c, l = lang) => {
  const e = c?.evidence;
  if (typeof e === "string") return e;
  return e?.[l] || e?.en || c?.evidenceText || "";
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Impact x effort matrix: program-drawn SVG scatter, job ids labelled,
// quadrant names in plain language. Effort is an estimate (labelled).
const consequenceOf = (c) => c.consequence || consequenceFor(c.id);

// One self-contained segment per job: paste to any AI and it can fix
// just this item. Tier segments bundle one priority level.
function jobPrompt(c, siteUrl) {
  const cons = consequenceOf(c);
  return [
    `Fix this one issue on ${siteUrl} (job ${c.jobId || ""}, ${c.tier}). Show the diff, do not change visible copy meaning, and report back by job id when done.`,
    `Problem: ${c.title.en}${cons ? ` — if not fixed: ${cons.en}` : ""}`,
    `Evidence: ${evText(c, "en")}`,
    `How to fix: ${c.fix.en} (est. ${c.effortHours}h)`,
    `Verify: ${c.verify?.en || "Re-run the audit; this check should pass."}`,
  ].join("\n");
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
    text = [
      `Fix these ${tierBtn.dataset.copyTier} issues on ${siteUrl}, in job order. Show the diff for each, do not change visible copy meaning, report back by job id.`,
      ...items.map((c) => "\n" + jobPrompt(c, siteUrl)),
    ].join("\n");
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

const scoreColor = (s) => s === null || s === undefined ? "var(--warn)"
  : s >= 80 ? "var(--signal)" : s >= 55 ? "var(--warn)" : "var(--fail)";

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

function render(report) {
  lastReport = report;
  lastCrawl = null;
  document.body.classList.add("has-result");
  $("crawl-result").hidden = true;
  $("result").hidden = false;
  $("result-mode-tag").textContent = I18N[lang].resultModeSingle;
  $("audited-url-top").textContent = report.finalUrl;
  const trio = (id, value) => {
    const el = $(id);
    el.style.color = scoreColor(value);
    animateCount(el, value);
  };
  trio("trio-seo", report.score);
  trio("trio-design", report.design?.score);
  if (isUnlocked()) trio("trio-security", report.security?.score);
  else { const el = $("trio-security"); el.textContent = I18N[lang].lockedShort; el.style.color = "var(--muted)"; el.classList.add("is-locked"); }
  if (isUnlocked()) $("trio-security").classList.remove("is-locked");
  $("scope-tags").textContent = I18N[lang].scopeTagsSingle;
  report.issueList = [...(report.checks || []), ...(report.design?.checks || []),
    ...(isUnlocked() ? (report.security?.checks || []) : [])]
    .filter((c) => c.status === "fail" || c.status === "warn")
    .map((c) => ({ id: c.id, title: c.title }));
  renderDiff(report);
  $("print-meta").textContent = I18N[lang].printMeta(
    report.finalUrl, new Date().toLocaleDateString(lang === "zh" ? "zh-TW" : "en"));
  $("deep-cta").hidden = isUnlocked();
  $("unlock-panel").hidden = isUnlocked();
  $("grade").textContent = report.blockedByWaf
    ? (lang === "zh" ? "無法檢測：被網站防護擋下了" : "Cannot audit: blocked by the site's protection")
    : `${report.grade} · ${gradeLabel(report.score, lang)} · ${report.stack}`;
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
    <ul class="weight-legend">${report.dimensions.map((d) => {
      const lost = d.score === null || d.score === undefined ? null
        : Math.round((100 - d.score) * d.weight / 100 * 10) / 10;
      return `<li><i class="swatch seg-${d.id}"></i><span>${esc(d[lang])}` +
        `<span class="dim-weight">${esc(I18N[lang].dimWeight(d.weight))}</span>` +
        (lost > 0 ? `<span class="dim-lost">${esc(I18N[lang].dimLost(lost))}</span>` : "") +
        `</span><strong${typeof d.score === "number" ? ` data-count="${d.score}"` : ""}>${d.score ?? "—"}</strong></li>`;
    }).join("")}</ul>
  </div><p class="contrib-note">${esc(I18N[lang].contribNote)}</p>`;
  $("dimensions").innerHTML = pieHtml + report.dimensions.map((d) => `
    <div class="dim-row">
      <span class="dim-name"><i class="swatch seg-${d.id}"></i>${esc(d[lang])}<span class="dim-weight">${esc(I18N[lang].dimWeight(d.weight))}</span></span>
      <span class="dim-score"${typeof d.score === "number" ? ` data-count="${d.score}"` : ""}>${d.score ?? "—"}</span>
      <div class="dim-bar"><div class="dim-fill" style="width:${d.score ?? 0}%"></div></div>
    </div>`).join("");
  animateCounts($("dimensions"));

  // Visual summary: design + traffic bars join the dimension bars above
  // (same row pattern, numbers always shown — never colour alone), plus
  // a P0/P1/P2 distribution bar with item counts and estimated hours.
  const barRow = (label, score, cls) => `
    <div class="dim-row">
      <span class="dim-name">${esc(label)}</span>
      <span class="dim-score"${typeof score === "number" ? ` data-count="${score}"` : ""}>${score ?? "—"}</span>
      <div class="dim-bar"><div class="dim-fill ${cls}" style="width:${score ?? 0}%"></div></div>
    </div>`;
  $("summary-chart").innerHTML =
    barRow(I18N[lang].chartDesign, report.design?.score, "fill-design") +
    barRow(I18N[lang].chartSecurity, isUnlocked() ? report.security?.score : null, "fill-security") +
    barRow(I18N[lang].chartTraffic, report.trafficReadiness?.score, "fill-traffic");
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

  const itemHtml = (c, i = 0) => `
    <li class="anim-item" style="--i:${Math.min(i, 8)}">
      <span class="job-tag">${esc(c.jobId || "")}</span><span class="tier tier-${c.tier}">${c.tier}</span>
      <span class="fix-head">${esc(c.title[lang])}</span>
      <span class="evidence"> — ${esc(evText(c))}</span>
      ${consequenceOf(c) ? `<p class="consequence">${I18N[lang].ifNotFixed}：${esc(consequenceOf(c)[lang])}</p>` : ""}
      <p class="fix-body">${esc(c.fix[lang])}</p>
      <p class="fix-meta">${I18N[lang].effort(c.effortHours)} · ${I18N[lang].verifyLabel}: ${esc(c.verify[lang])}</p>
      <p class="job-actions"><button type="button" class="copy-job-btn" data-copy-job="${esc(c.jobId || "")}">${I18N[lang].copyJob}</button></p>
    </li>`;
  const p0Items = plan?.tiers?.P0 || [];
  $("summary-line").textContent = report.blockedByWaf
    ? $("grade").textContent
    : I18N[lang].summarySingle(
        report.score ?? "—", report.design?.score ?? "—",
        isUnlocked() ? `${report.security?.score ?? "—"} ${lang === "zh" ? "分" : ""}`.trim() : I18N[lang].lockedShort,
        p0Items.length);
  $("p0-list").innerHTML = p0Items.map(itemHtml).join("");
  renderTierCopy($("tier-copy-row"), report);
  renderMatrix($("matrix-chart"),
    [...(plan?.tiers?.P0 || []), ...(plan?.tiers?.P1 || []), ...(plan?.tiers?.P2 || [])]);
  $("p0-none").hidden = p0Items.length > 0;
  $("all-pass").hidden = !(plan && plan.totalItems === 0);
  $("top3").innerHTML = (plan?.top3 || []).map(itemHtml).join("");
  $("action-plan").innerHTML = ["P0", "P1", "P2"].map((tier) => {
    const items = plan?.tiers?.[tier] || [];
    if (!items.length) return "";
    return `<div class="tier-group"><button type="button" class="tier-toggle" aria-expanded="true">${tier} · ${items.length}<span class="tier-chevron" aria-hidden="true">▾</span></button><div class="tier-body"><div class="tier-inner"><ol class="priorities">${items.map(itemHtml).join("")}</ol></div></div></div>`;
  }).join("");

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
    : `<p class="fix-body">${lang === "zh" ? "抽樣範圍內沒有發現壞連結、孤兒頁、重複標題等全站問題。" : "No broken links, orphans or duplicate titles found within the sample."}</p>`)
    + `<p class="fix-body">${esc(depthLine)}</p>`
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
  const crawlP0 = r.actionPlan?.tiers?.P0 || [];
  $("crawl-summary").textContent = I18N[lang].summaryCrawl(r.averageScore ?? "—", r.minScore ?? "—", crawlP0.length);
  $("crawl-worst-note").hidden = !(typeof r.minScore === "number" && r.minScore >= 90);
  $("crawl-url").textContent = r.homeUrl;
  $("crawl-note").textContent = [r.scope?.note?.[lang], r.security?.note?.[lang], r.security?.boundary?.[lang]]
    .filter(Boolean).join(" ");
  const pageBtn = (url) => `<button type="button" class="crawl-page-link" data-page="${esc(url)}">${esc(url)}</button>`;
  $("crawl-worst").innerHTML = r.worstPages.map((pg) => `
    <div class="dim-row">
      <span class="dim-name">${pageBtn(pg.url)}</span>
      <span class="dim-score" data-count="${pg.score}">${pg.score}</span>
      <div class="dim-bar"><div class="dim-fill" style="width:${pg.score}%"></div></div>
    </div>`).join("");
  animateCounts($("crawl-worst"));
  $("crawl-issues").innerHTML = r.issues.slice(0, 15).map((i) => `<div class="check-row">
      <span class="st-${i.failPages ? "fail" : "warn"}">${i.failPages ? "✗" : "!"}</span>
      <span>${esc(i.title[lang])}</span>
      <span class="evidence">${I18N[lang].affectedPages(i.affectedPages)}</span>
    </div>`).join("");
  const itemHtml = (c, i = 0) => `
    <li class="anim-item" style="--i:${Math.min(i, 8)}">
      <span class="job-tag">${esc(c.jobId || "")}</span><span class="tier tier-${c.tier}">${c.tier}</span>
      <span class="fix-head">${esc(c.title[lang])}</span>
      <span class="affected"> ${I18N[lang].affectedPages(c.affectedPages)}</span>
      <span class="evidence"> — ${esc(evText(c))}</span>
      ${consequenceOf(c) ? `<p class="consequence">${I18N[lang].ifNotFixed}：${esc(consequenceOf(c)[lang])}</p>` : ""}
      <p class="fix-body">${esc(c.fix[lang])}</p>
      <p class="fix-meta">${I18N[lang].effort(c.effortHours)} · ${esc(c.exampleUrl || "")}</p>
      <p class="job-actions"><button type="button" class="copy-job-btn" data-copy-job="${esc(c.jobId || "")}">${I18N[lang].copyJob}</button></p>
    </li>`;
  ensureJobIds(r.actionPlan);
  $("crawl-p0-list").innerHTML = crawlP0.map(itemHtml).join("");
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
    : `<p class="fix-body">${lang === "zh" ? "抽樣頁面沒有共用同一版型的群組（每種網址模式不到 2 頁）。" : "No shared-template groups in the sample (every URL pattern has fewer than 2 pages)."}</p>`;
  renderSiteAnalysis(r);
  $("crawl-p0-none").hidden = crawlP0.length > 0;
  $("crawl-plan").innerHTML = ["P0", "P1", "P2"].map((tier) => {
    const items = r.actionPlan?.tiers?.[tier] || [];
    if (!items.length) return "";
    return `<div class="tier-group"><button type="button" class="tier-toggle" aria-expanded="true">${tier} · ${items.length}<span class="tier-chevron" aria-hidden="true">▾</span></button><div class="tier-body"><div class="tier-inner"><ol class="priorities">${items.map(itemHtml).join("")}</ol></div></div></div>`;
  }).join("");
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
    ...(r.actionPlan?.tiers?.P2 || [])];
  const lines = [
    `Fix the issues below across ${r.homeUrl} (sampled ${r.auditedPages} of ${r.totalDiscovered} pages). Work in P0 -> P1 -> P2 order, show the diff for each, and do not change visible copy meaning.`,
    ...items.slice(0, 15).map((c, i) =>
      `${c.jobId || i + 1}. [${c.tier}] ${c.title.en} — affects ${c.affectedPages} sampled page(s), e.g. ${c.exampleUrl || ""}. Evidence: ${evText(c, "en")}. Fix: ${c.fix.en} (est. ${c.effortHours}h) Report back by job id when done.`),
  ];
  await navigator.clipboard.writeText(lines.join("\n"));
  $("crawl-fixprompt-btn").textContent = I18N[lang].copied;
  setTimeout(() => { $("crawl-fixprompt-btn").textContent = I18N[lang].fixPrompt; }, 2000);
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
  const items = r.actionPlan
    ? [...r.actionPlan.tiers.P0, ...r.actionPlan.tiers.P1, ...r.actionPlan.tiers.P2]
    : r.priorities.map((c) => ({ tier: "P1", ...c, verify: { en: "Re-run the audit; this check should pass." }, effortHours: 1 }));
  const lines = [
    `Fix the issues below on ${r.finalUrl} (stack: ${r.stack}, site type: ${r.siteType?.type || "other"}). Work in P0 -> P1 -> P2 order, show the diff for each, and do not change visible copy meaning. After each fix, verify as stated.`,
    ...items.slice(0, 15).map((c, i) =>
      `${c.jobId || i + 1}. [${c.tier}] ${c.title.en} — evidence: ${evText(c, "en")}. Fix: ${c.fix.en} Verify: ${c.verify.en} (est. ${c.effortHours}h) Report back by job id when done.`),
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
  } catch { /* private mode etc. — comparison is optional */ }
}

window.addEventListener("beforeprint", () =>
  document.querySelectorAll("details.fold-block").forEach((d) => { d.dataset.wasOpen = d.open ? "1" : ""; d.open = true; }));
window.addEventListener("afterprint", () =>
  document.querySelectorAll("details.fold-block").forEach((d) => { d.open = d.dataset.wasOpen === "1"; }));
$("print-btn").addEventListener("click", () => window.print());
$("crawl-print-btn").addEventListener("click", () => window.print());
$("sample-btn")?.addEventListener("click", () => $("example-btn").click());
$("example-btn").addEventListener("click", () => {
  $("url-input").value = "example.com";
  $("audit-form").requestSubmit();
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
    `SEO score: ${r.score ?? "—"}/100 (${r.grade}) · Design: ${r.design?.score ?? "—"}/100 · Traffic readiness: ${r.trafficReadiness?.score ?? "—"}/100`,
    "",
    "## Dimension scores",
    ...r.dimensions.map((d) => `- ${d[lang]}: ${d.score ?? "—"}/100`),
    "",
    `## ${I18N[lang].top3Title}`,
    ...(r.actionPlan?.top3 || []).map((c, i) =>
      `${i + 1}. [${c.tier}] ${c.title[lang]} — ${evText(c)}\n   ${c.fix[lang]}`),
    "",
    `## ${I18N[lang].allChecks}`,
    ...r.checks.map((c) => `- ${icon[c.status]} ${c.title[lang]} — ${evText(c)}`),
    "",
    "Generated by https://seo-audit-skill.pages.dev (single-page check).",
  ];
  return lines.join("\n");
}

$("download-md-btn").addEventListener("click", () => {
  if (lastReport) download("site-health-report.md", reportMarkdown(lastReport), "text/markdown");
});
$("download-json-btn").addEventListener("click", () => {
  if (lastReport) download("site-health-report.json", JSON.stringify(lastReport, null, 2), "application/json");
});

$("audit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  let url = $("url-input").value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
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
  for (const [id, active] of [["cat-site", cat === "site"], ["cat-repo", cat === "repo"], ["cat-tools", cat === "tools"]]) {
    $(id).classList.toggle("is-active", active);
    $(id).setAttribute("aria-pressed", String(active));
  }
  $("panel-site").hidden = cat !== "site";
  $("panel-repo").hidden = cat !== "repo";
  $("panel-tools").hidden = cat !== "tools";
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
  ctx.fillText("seo-audit-skill.pages.dev", 60, 580);
  canvas.toBlob((blob) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "site-pk.png";
    a.click();
    URL.revokeObjectURL(a.href);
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
        <p class="fix-head"><span class="job-tag">${esc(i.jobId || "")}</span> ${esc(i.title[lang])}</p>
        <p class="fix-body">${esc(i.evidence[lang])}</p>
        ${i.consequence ? `<p class="fix-body">${lang === "zh" ? "不修會怎樣" : "If not fixed"}: ${esc(i.consequence[lang])}</p>` : ""}
        <p class="fix-body">${esc(i.fix[lang])}</p>
        <p class="tier-copy-row"><button type="button" data-copy-repo="${esc(i.jobId || "")}">${lang === "zh" ? "複製這段給 AI" : "Copy this job for your AI"}</button></p>
      </li>`).join("")}</ol>` : "").join("");
    extraSection(`<p class="result-mode"><span class="mode-tag">${lang === "zh" ? "倉庫健檢" : "Repo check"}${r.deep ? (lang === "zh" ? "・深度" : " · deep") : (lang === "zh" ? "・基本" : " · basic")}</span>
      <span class="audited-url">${esc(r.repo.fullName)}</span></p>
      <div class="trio"><div class="trio-item"><span class="trio-label">${lang === "zh" ? "倉庫分數" : "Repo score"}</span>
      <span class="trio-num" data-count="${r.score}">${r.score}</span></div></div>
      <p class="summary-line">${esc(r.repo.description || "")} ★ ${r.repo.stars ?? "—"} · ${esc(r.repo.license || (lang === "zh" ? "無授權" : "no license"))}</p>
      ${checkRows(r.checks)}
      <h2>${lang === "zh" ? "施工單" : "Fix plan"}</h2>${plan}
      <p class="fix-body">${esc(r.boundary[lang])}</p>
      ${r.deep ? "" : `<p class="fix-body">${lang === "zh" ? "深度檢測（完整檔案樹、疑似密鑰檔名、README 連結抽查）分享解鎖後可用。" : "Deep check (full tree, secret filenames, README links) unlocks by sharing."}</p>`}`);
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

$("copy-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const r = analyzeCopy($("copy-input").value);
  const out = $("copy-out");
  if (!r.count) { out.innerHTML = `<p class="fix-body">${esc(I18N[lang].copyClean)}</p>`; return; }
  out.innerHTML = `<p class="fix-body">${esc(I18N[lang].copyLevel(r.count, I18N[lang].copyLevels[r.level]))}</p>` +
    r.marks.map((m) => `<div class="check-row"><span class="st-warn">!</span><span>${esc(m.match)}</span><span class="evidence">${esc(m.suggestion[lang])}</span></div>`).join("");
});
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
      ${p.image ? `<img src="${esc(p.image)}" alt="">` : ""}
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

$("email-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const domain = $("email-input").value.trim();
  if (!domain) return;
  $("error-panel").hidden = true;
  try {
    const r = await apiGet(`email=${encodeURIComponent(domain)}`);
    extraSection(`<p class="result-mode"><span class="mode-tag">${lang === "zh" ? "網域信件健康" : "Email health"}</span>
      <span class="audited-url">${esc(r.domain)}</span></p>
      <div class="trio"><div class="trio-item"><span class="trio-label">${lang === "zh" ? "信件分數" : "Email score"}</span>
      <span class="trio-num" data-count="${r.score}">${r.score}</span></div></div>
      ${checkRows(r.checks)}
      <p class="fix-body">${esc(r.boundary[lang])}</p>`);
  } catch (err) { showError(err.code, err.message); }
});

$("track-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const out = $("track-result");
  out.textContent = I18N[lang].running;
  try {
    let lastErr;
    for (const base of API_ENDPOINTS) {
      try {
        const resp = await fetch(base.replace(/\/api\/audit$/, "/api/subscribe"), {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: $("track-email").value.trim(),
            url: $("track-url").value.trim() }),
        });
        const data = await resp.json().catch(() => null);
        out.textContent = (lang === "zh" ? data?.messageZh || data?.errorZh
          : data?.message || data?.error) || "";
        return;
      } catch (err) { lastErr = err; }
    }
    throw lastErr;
  } catch (err) {
    out.textContent = lang === "zh" ? "送出失敗，等一下再試。" : "Could not submit. Try again later.";
  }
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
  const color = score >= 90 ? "#2ea44f" : score >= 75 ? "#7ab648" : score >= 60 ? "#d9a514" : score >= 40 ? "#e07b24" : "#c0392b";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + rw}" height="24" role="img" aria-label="${label} ${right}"><rect width="${lw}" height="24" fill="#333"/><rect x="${lw}" width="${rw}" height="24" fill="${color}"/><text x="${lw / 2}" y="16" fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${label}</text><text x="${lw + rw / 2}" y="16" fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${right}</text></svg>`;
  const reportUrl = `${location.origin}${location.pathname}?url=${encodeURIComponent(lastReport.finalUrl || "")}`;
  const embed = `<a href="${reportUrl}"><img src="data:image/svg+xml;utf8,${encodeURIComponent(svg)}" alt="${label} ${score}/100"></a>`;
  out.innerHTML = `<p>${svg}</p>
    <p class="fix-body">${lang === "zh" ? `靜態徽章：${date} 檢測分數寫死在圖裡，重測後重新產生，不會自己更新。複製下面這段貼到你的網站：` : `Static badge: the ${date} score is baked in; regenerate after re-auditing. Copy this embed code:`}</p>
    <textarea readonly rows="4" style="width:100%">${esc(embed)}</textarea>`;
});

applyLang();
const presetParams = new URLSearchParams(location.search);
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
