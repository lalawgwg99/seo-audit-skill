// consequences.js — one plain-language "what happens if you don't fix
// this" sentence per check, bilingual. Honest, not scary: consequences
// state the real effect (invisible, unclickable, untrusted…), never
// invented penalties. Small deductions say the impact is small.

export const CONSEQUENCES = {
  // SEO — crawlable & indexable
  "https": {
    zh: "瀏覽器會在網址旁標示「不安全」，客人看到就不敢填表單或刷卡。",
    en: "Browsers label the site “Not secure”, and visitors hesitate to submit forms or pay.",
  },
  "status": {
    zh: "這一頁打不開或回錯誤，Google 找不到內容，客人點進來只看到錯誤頁。",
    en: "The page errors out: Google cannot index it and visitors land on an error page.",
  },
  "redirects": {
    zh: "轉址繞太多圈會讓頁面變慢，少數情況下 Google 會中途放棄抓取。影響不大，但修起來便宜。",
    en: "Long redirect chains slow the page and can make Google give up mid-crawl. Small impact, cheap fix.",
  },
  "canonical": {
    zh: "Google 分不清哪個網址是正版，可能把流量和排名分散到重複頁面。",
    en: "Google cannot tell which URL is the original, so traffic and ranking signals split across duplicates.",
  },
  "robots-meta": {
    zh: "這一頁等於告訴 Google「不要收錄我」，再好的內容也搜不到。",
    en: "This page tells Google “do not index me” — even great content stays unfindable.",
  },
  "robots-txt": {
    zh: "沒有 robots.txt，搜尋引擎只能自己猜哪些頁能抓，也找不到你的 sitemap 位置。",
    en: "Without robots.txt, crawlers guess what they may fetch and cannot find your sitemap location.",
  },
  "sitemap": {
    zh: "Google 要靠連結慢慢摸到你的頁面，新頁面被發現的速度會慢很多。",
    en: "Google must discover pages by following links, so new pages get found much more slowly.",
  },
  // SEO — structure & content
  "title": {
    zh: "標題是搜尋結果的第一行，寫不好客人就不點，點閱率直接受影響。",
    en: "The title is the first line in search results; a weak one costs clicks directly.",
  },
  "meta-description": {
    zh: "搜尋結果的說明文字會由 Google 自己亂湊，常常湊出看不懂的句子，客人就不點了。",
    en: "Google invents the search-result description for you, often incoherently, and people skip the result.",
  },
  "h1": {
    zh: "客人與 Google 都看不出這一頁在講什麼，停留和理解都會打折。",
    en: "Neither visitors nor Google can tell what the page is about at a glance.",
  },
  "heading-order": {
    zh: "標題階層亂跳主要影響閱讀輔助工具與內容理解，影響小，但修起來也快。",
    en: "Skipped heading levels mostly hurt assistive tools and content parsing. Small impact, quick fix.",
  },
  "content-length": {
    zh: "內容太薄，Google 會覺得這一頁沒回答到問題，搜尋時不容易排前面。",
    en: "Thin content looks like it does not answer the search, so it rarely ranks well.",
  },
  "internal-links": {
    zh: "站內連結太少，客人逛不下去，Google 也摸不到你的其他頁面。",
    en: "Few internal links mean visitors stop browsing and Google cannot reach your other pages.",
  },
  "link-text": {
    zh: "連結文字沒講清楚連去哪，Google 和看不到畫面的人都不知道點下去是什麼。",
    en: "Vague link text tells neither Google nor screen-reader users where the link goes.",
  },
  "img-dimensions": {
    zh: "圖片沒先留位置，載入時文字會被推來推去，客人看到一半位置跑掉。",
    en: "Images without reserved space push text around while loading; readers lose their place.",
  },
  "script-weight": {
    zh: "script 太多太重，手機開頁要等很久，客人等不及就關掉。",
    en: "Too many heavy scripts make phones wait; visitors leave before the page works.",
  },
  favicon: {
    zh: "分頁和搜尋結果沒有小圖示（或只有宣告、缺實檔，Bing 會顯示舊圖標），看起來像沒做完的網站，信任感打折。",
    en: "No favicon in tabs or search results (or declared but the files are missing, so Bing shows a stale icon) looks unfinished and costs trust.",
  },
  // SEO — performance & mobile
  "load-time": {
    zh: "頁面開太慢，客人等不及就關掉，手機上尤其明顯。",
    en: "Slow pages lose visitors before anything renders, especially on phones.",
  },
  "html-size": {
    zh: "HTML 太肥會拖慢第一次顯示，影響偏小，但通常代表有東西可以瘦身。",
    en: "Oversized HTML delays first paint. Modest impact, usually a sign something can be trimmed.",
  },
  "mixed-content": {
    zh: "https 頁面載入 http 資源，瀏覽器可能直接擋下圖片或功能，畫面會破圖。",
    en: "Browsers may block the insecure resources, leaving broken images or dead features.",
  },
  "viewport": {
    zh: "手機上會變成桌面版縮小字，客人要放大縮小才能看，多半直接離開。",
    en: "On phones the desktop layout shrinks to unreadable text; most visitors just leave.",
  },
  // SEO — structured data & trust
  "json-ld": {
    zh: "Google 少了結構化資料，搜尋結果不會出現星等、價格、FAQ 這類加分顯示。",
    en: "Without structured data, results miss rich extras like stars, prices or FAQ snippets.",
  },
  "lang": {
    zh: "瀏覽器與搜尋引擎不知道頁面是什麼語言，翻譯與地區搜尋都可能判斷錯誤。影響小。",
    en: "Browsers and search engines must guess the language, which can misfire translation and regional search. Small impact.",
  },
  "img-alt": {
    zh: "圖片沒有說明文字，看不到圖的人（和 Google）就不知道圖裡是什麼。",
    en: "Images without alt text are invisible to screen readers and to Google image search.",
  },
  "landmarks": {
    zh: "缺少語意地標主要影響閱讀輔助工具導覽，影響小，但補上不花什麼時間。",
    en: "Missing landmarks mainly affect assistive navigation. Small impact, quick to add.",
  },
  // SEO — AI search & social
  "og-basic": {
    zh: "連結貼到 LINE／FB 時不會出現標題和說明，看起來像可疑連結，沒人敢點。",
    en: "Shared links show no title or description and look suspicious, so nobody clicks.",
  },
  "og-image": {
    zh: "分享時沒有預覽圖，貼文在社群上幾乎隱形，點閱少很多。",
    en: "Shares without a preview image are nearly invisible in social feeds and get far fewer clicks.",
  },
  "twitter-card": {
    zh: "在 X（Twitter）分享時不會有大圖卡片，影響小，有做社群再補。",
    en: "Shares on X get no large card. Small impact; add it if you use X.",
  },
  "ai-search-bots": {
    zh: "AI 搜尋（ChatGPT、Perplexity 等）抓不到你的頁面，答案裡就不會出現你的內容。",
    en: "AI search engines cannot fetch the page, so your content cannot appear in their answers.",
  },
  "jsonld-visible": {
    zh: "結構化資料和畫面內容對不上，Google 可能忽略這份資料。影響小。",
    en: "Structured data that does not match visible content may simply be ignored. Small impact.",
  },
  "ai-training-bots": {
    zh: "這是資訊項：決定要不要讓 AI 拿你的內容去訓練，沒有對錯，看你的意願。",
    en: "Informational: whether AI may train on your content is your choice, not a ranking factor.",
  },
  "llms-txt": {
    zh: "這是資訊項：Google 官方表示搜尋不使用 llms.txt，其他 AI 工具可能讀，屬選配，沒放不扣分。",
    en: "Informational: Google states Search does not use llms.txt; other AI tools may read it. Optional, lacking one costs nothing.",
  },
  "schema-fields": {
    zh: "標記寫了卻缺核心欄位，機器讀不到金額、庫存或星等，也不符合複合式結果資格，等於白寫。",
    en: "Schema missing core fields cannot qualify for price, stock or star rich results — the markup is wasted.",
  },
  "review-markup": {
    zh: "有真實評價卻沒標記，搜尋結果看不到星等，少了一個被信任的理由。影響偏小。自家評價標自己不顯示星等，假評價可能被人工處置。",
    en: "Real reviews without markup show no stars in search, losing a trust signal. Modest impact. Self-serving reviews do not show stars; fake reviews can trigger a manual action.",
  },
  "entity-signals": {
    zh: "讀者和 Google 不知道這站背後是誰、官方帳號在哪，信任感打折。",
    en: "Readers and Google cannot tell who is behind the site or where the official profiles are, which costs trust.",
  },
  "faq-consistency": {
    zh: "FAQ 標記寫了頁面上看不到的問答，違反 Google 規定，標記可能被忽略，嚴重時影響信任。",
    en: "FAQ markup with questions not visible on the page breaks Google's rules; the markup may be ignored and trust damaged.",
  },
  // Design — static signals
  "d-heading-scale": {
    zh: "大標題跟正文差不多大，客人掃一眼抓不到這頁重點。",
    en: "A headline barely bigger than body text gives visitors nothing to anchor on.",
  },
  "d-palette": {
    zh: "顏色到處都是新的，畫面看起來亂，品牌感也散掉。",
    en: "One-off colours everywhere make the page look messy and dilute the brand.",
  },
  "d-font-size": {
    zh: "手機字太小，客人要瞇著眼看，長輩客群直接放棄。",
    en: "Tiny phone text makes visitors squint; older customers give up entirely.",
  },
  "d-line-height": {
    zh: "行距太擠，長段文字看起來很累，客人掃兩眼就滑走。",
    en: "Cramped line height makes paragraphs tiring; people skim and leave.",
  },
  "d-responsive": {
    zh: "版面沒有針對手機調整，客人用手機看會很痛苦，而多數流量來自手機。",
    en: "No mobile adaptation means most of your traffic — phones — gets a painful layout.",
  },
  "d-touch-css": {
    zh: "按鈕太小或太擠，手指容易按錯，客人會覺得網站很難用。",
    en: "Small or crowded tap targets cause mis-taps and make the site feel broken.",
  },
  "d-overflow-risk": {
    zh: "畫面可能左右溢出，手機上要左右滑才能看完，體驗很差。",
    en: "Content may spill sideways, forcing horizontal scrolling on phones.",
  },
  "d-contrast-static": {
    zh: "文字和背景對比太低，陽光下或視力不好的人根本看不見。",
    en: "Low text contrast is unreadable in sunlight or for anyone with weaker vision.",
  },
  "d-first-screen": {
    zh: "第一屏看不到重點或主要按鈕，客人不知道這站能幹嘛就離開了。",
    en: "If the first screen shows no clear point or action, visitors leave without understanding the site.",
  },
  "d-box-nesting": {
    zh: "框套框太多，手機上內容被擠窄、看起來廉價，影響的是信任感。",
    en: "Boxes inside boxes squeeze phone content and look cheap, which erodes trust.",
  },
  "d-ai-template": {
    zh: "版面太像 AI 模板，客人會覺得不專業、不敢下單。這是風格判斷，不進硬分數。",
    en: "An AI-template look reads as unprofessional and hurts ordering confidence. Style judgement, not in the hard score.",
  },
  // Design — rendered
  "r-overflow": {
    zh: "實測畫面真的左右溢出，手機客人要左右滑，重要按鈕可能被切掉。",
    en: "Measured overflow: phone visitors must scroll sideways and key buttons may be cut off.",
  },
  "r-small-text": {
    zh: "實測有不少文字小於好讀尺寸，手機上看得很吃力。",
    en: "Measured small text: much of the page is hard to read on a phone.",
  },
  "r-touch": {
    zh: "實測有按鈕小於手指好按的尺寸，容易按錯或按不到。",
    en: "Measured tap targets below finger size: easy to mis-tap or miss.",
  },
  "r-contrast": {
    zh: "實測有文字對比不足，看不清楚的客人會直接跳過那段內容。",
    en: "Measured low-contrast text: visitors who cannot read it skip that content entirely.",
  },
  "r-first-screen": {
    zh: "實測第一屏沒有主要操作，客人進站不知道下一步要做什麼。",
    en: "Measured first screen has no main action; visitors do not know what to do next.",
  },
  "r-line-height": {
    zh: "實測行距偏擠，長文閱讀容易累。影響偏小。",
    en: "Measured cramped line height makes long reads tiring. Modest impact.",
  },
  "r-box-nesting": {
    zh: "實測框層太多，內容寬度被吃掉，手機閱讀更窄。影響的是觀感與信任。",
    en: "Measured deep box nesting eats content width on phones, hurting feel and trust.",
  },
  // Security — passive hygiene
  "sec-https": {
    zh: "沒有加密連線，客人在公共 Wi-Fi 填的資料可能被看見，瀏覽器也會警告。",
    en: "Unencrypted traffic can be read on public Wi-Fi, and browsers warn visitors.",
  },
  "sec-https-redirect": {
    zh: "打網域的客人可能落在未加密版本，資料在路上沒有保護。",
    en: "Visitors typing the domain may land on the unencrypted version with data exposed in transit.",
  },
  "sec-mixed-content": {
    zh: "安全頁面混入不安全資源，瀏覽器可能擋下，畫面破圖或功能失效。",
    en: "Insecure resources on a secure page may be blocked, breaking images or features.",
  },
  "sec-form-transport": {
    zh: "表單用未加密方式送出，密碼或個資在路上可能被攔截。這是真風險，先修。",
    en: "Forms sent unencrypted can expose passwords and personal data in transit. A real risk — fix first.",
  },
  "sec-csp": {
    zh: "少了這道防線，網站若被注入惡意 script，瀏覽器不會幫忙擋。平常沒事，出事時差很多。",
    en: "Without this guardrail, injected scripts run unchecked. Quiet normally, costly when attacked.",
  },
  "sec-hsts": {
    zh: "第一次用 http 連進來的客人，可能被中途降級成不安全連線。影響偏小，補上很便宜。",
    en: "First-time http visitors can be downgraded to insecure connections. Small impact, cheap fix.",
  },
  "sec-frame": {
    zh: "別的網站可以把你的頁面嵌進去騙點擊（點擊劫持），客人以為在點別的東西。",
    en: "Other sites can embed your page to trick clicks (clickjacking).",
  },
  "sec-nosniff": {
    zh: "瀏覽器可能把上傳檔案猜成 script 執行，是已知的攻擊跳板。補上只是一行標頭。",
    en: "Browsers may sniff uploaded files as scripts — a known attack stepping stone. One header fixes it.",
  },
  "sec-referrer": {
    zh: "跳到外站時會把完整網址（含可能的 token）洩漏出去。影響偏小。",
    en: "Full URLs (possibly with tokens) leak to external sites. Small impact.",
  },
  "sec-permissions": {
    zh: "嵌入的內容可以要求相機、麥克風、定位，沒有清單限制。影響偏小。",
    en: "Embedded content can request camera, microphone or location without an allowlist. Small impact.",
  },
  "sec-cookies": {
    zh: "Cookie 少了安全旗標，可能被竊取或跨站濫用，登入狀態有風險。",
    en: "Cookies without safety flags can be stolen or abused cross-site, risking sessions.",
  },
  "sec-version-leak": {
    zh: "伺服器自報版本號，等於告訴攻擊者該試哪個已知漏洞。拿掉就好。",
    en: "Announcing server versions tells attackers exactly which known exploits to try.",
  },
  "sec-old-js": {
    zh: "舊版函式庫有已知漏洞，攻擊者有現成工具可以打。這是真風險。",
    en: "Outdated libraries have known vulnerabilities with ready-made exploits. A real risk.",
  },
  "sec-dir-listing": {
    zh: "目錄列表外露，任何人都能瀏覽你網站的檔案清單，可能找到不該公開的東西。",
    en: "Exposed directory listings let anyone browse your file tree and find things that should not be public.",
  },
  "sec-sensitive-files": {
    zh: "敏感檔案外露，裡面的密鑰或設定可能已被人看見。立刻移除並輪替密鑰。",
    en: "Exposed sensitive files may already have leaked secrets. Remove immediately and rotate keys.",
  },
  "sec-safe-browsing": {
    zh: "Chrome 會跳整頁紅色警告，客人幾乎全部被嚇跑，搜尋結果也可能被標記。這是最優先處理的一件。",
    en: "Chrome shows a full-page red warning; nearly every visitor turns back. Fix this before anything else.",
  },
};

export function consequenceFor(id) {
  return CONSEQUENCES[id] || null;
}
