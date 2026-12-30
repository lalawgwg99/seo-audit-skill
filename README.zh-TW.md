# AuditGo 網站健檢 — SEO 檢測 Skill + 網頁檢測器

**貼上網址，看懂你的站哪裡該先修。**免費網站健檢：SEO、設計、
安全三科分數，每件問題附實際抓到的證據，P0/P1/P2 施工單
一鍵複製給 AI 照著修，機械問題還能自動開修復 PR。
不用註冊、不嚇人、不賣課。同一個引擎，三個入口：AI agent
skill、零依賴 CLI、網頁檢測器。站型與變現是依頁面訊號的
判斷建議，附判斷依據，不寫成檢測事實。

![網站健檢首頁（桌機）：貼上網址，看出哪裡該先修](evidence/cut-1440-home.png)

![範例報告卡：example.com 得分 48/100，附各維度條](assets/share-report-example.png)

*上圖是 example.com 的真實報告卡（SEO 48、設計 75、安全 70、
流量承接 10），和線上檢測器回傳的數字相同。評分已收緊：
85 以上算好、95 以上才優秀。*

🌐 網頁檢測器：https://audit.taicalc.com · 繁中版：https://audit.taicalc.com/zh/ · 指南：[SEO 檢查清單](https://audit.taicalc.com/guide/seo-checklist)、[安全標頭白話版](https://audit.taicalc.com/guide/security-headers) ·
鏡像：https://lalawgwg99.github.io/seo-audit-skill/

English version: [README.md](README.md)

## 安裝 agent skill

```bash
npx skills add lalawgwg99/seo-audit-skill --skill seo-audit
```

格式相容於會讀 `SKILL.md` 的 agent（Claude Code、Codex、Cursor、
Gemini CLI、Muse 等）。老實說：引擎與 CLI 每次改版都在這裡
跑測試；上面每個 agent 宿主是格式相容、尚未由我們逐一實測，
你在哪個裡面跑過，歡迎開 issue 回報結果。也可以手動把
`skills/seo-audit/` 複製到你的 agent skills 資料夾。

裝好後跟你的 agent 說：「檢測 https://example.com 的 SEO，
告訴我先改哪裡。」

## 直接用 CLI

檢測 CLI 需要 Node.js ≥ 18，零依賴、不用安裝。深度渲染 CLI
（`bin/design-deep.mjs`）另外需要 Node.js ≥ 22 與本機
Chrome/Chromium：

```bash
git clone https://github.com/lalawgwg99/seo-audit-skill.git
cd seo-audit-skill
node bin/seo-audit.mjs https://example.com --zh     # 繁體中文報告
node bin/seo-audit.mjs https://example.com          # English report
node bin/seo-audit.mjs https://example.com --md     # Markdown
node bin/seo-audit.mjs https://example.com --json   # audit.json
node bin/seo-audit.mjs https://example.com --fix-plan  # P0/P1/P2 施工單 + AI 修復提示
node bin/design-deep.mjs https://example.com           # 深度渲染：390px/1440px 截圖 + metrics.json
node bin/seo-audit.mjs https://example.com --rendered design-deep-out/metrics.json
node bin/seo-audit.mjs https://example.com --crawl    # 爬全站（預設上限 500 頁）
node bin/seo-audit.mjs https://example.com --crawl --max-pages 50 --md --zh
node bin/seo-audit.mjs https://example.com --pagespeed --zh  # Google PageSpeed 實測 CWV（可選 --psi-key / PSI_API_KEY）
node bin/seo-audit.mjs --compare old.json new.json --zh      # 兩份 JSON 報告差異
```

## 自動修復：開修復 PR

只修機械項目——缺的 meta/OG/Twitter 標籤、canonical、JSON-LD
骨架、viewport、lang、favicon 連結、alt 佔位（標記人工確認）、
robots.txt、sitemap.xml 與安全的 `_headers`。文案和標題不自動
改，CSP 不自動加。預設先看 diff，確認才寫入或開 PR（絕不推 main）。

```bash
node bin/autofix.mjs . --site-url https://your-site.example        # 預覽 diff
node bin/autofix.mjs . --site-url https://your-site.example --pr   # 開分支＋PR
node bin/autofix.mjs . --site-url https://your-site.example --retest  # 修前/修後對照
```

細節見 [docs/autofix.md](docs/autofix.md)。Fixture 實測：SEO
本機估算 42 → 74，重跑冪等。

**複測補上閉環。** `--retest` 先測線上站；`--apply` 後印本機
修前/修後對照（分數、修好幾件、剩幾件要人工），`--pr` 後明說
合併部署後再複測——或用 `--retest-url` 指預覽部署，馬上跟線上
站對照。網頁報告也有同一環：「修完回來複測」折疊＋可複製的
複測連結，施工單尾端附複測指令。

每份報告最後還有「成長清單」：工具代做不了的三件人工事項——到
Google Search Console 提交 sitemap、寫針對搜尋詞的文章、寫一篇
跟競品的比較文，依站型給對應建議。分數高只是地基，流量靠內容，
不承諾訪客數。

## 三大分類：網站、倉庫、小工具

- **網站健檢**——單頁、全站抽樣（20 頁）、雙站 PK（並排三科分數、
  白話結論、先補哪件、分享圖卡）。全站分析加壞連結、孤兒頁、
  重複標題／描述、canonical／hreflang 問題與內鏈深度，抽樣邊界明示。
  站型專屬檢查（電商／本地店家／內容／AI 就緒）自動開啟、不扣分。
- **倉庫健檢**——GitHub 倉庫健康（CLI `--repo owner/repo`）：README、
  授權、CI／測試、推廣訊號、疑似密鑰檔名（只看檔名）。
  基本免費、深度分享解鎖。
- **小工具**——AI 味文案檢查（貼文字標空話/口號/長句、附白話改法、
  瀏覽器內運算不送出、不判斷作者）、X 貼文訊號檢查＋權重試算
  （官方公開權重、草稿不送出、不是 X 分數）、分享預覽模擬（LINE／Facebook／X）。
  徽章、MCP、
  GitHub Actions 範本收在小工具的「給開發者」折疊區。
  首屏只留網址輸入；矩陣圖與上次比較預設收合；解鎖面板在
  看到分數後才出現。動畫五處（分數跳動、圓餅長出、檢測掃描、
  施工單收合、PK 分數條），減少動態設定下全靜態。

另外：給其他 AI 用的 MCP server（`node bin/mcp-server.mjs`，零依賴）、
用你自己 OAuth 授權的 Search Console 機會頁 CLI（`node bin/gsc.mjs auth`，
資料只在本機）、定期抽樣＋分數下降提醒的 GitHub Actions 範本
（`examples/github-actions/scheduled-audit.yml`）。

## GitHub Action：網站壞掉 CI 直接擋

部署後加一步，自動健檢正式頁面。分數低於你設的門檻、或出現
致命問題（不小心加了 `noindex`、robots 擋 Googlebot、4xx、沒
HTTPS），workflow 直接失敗——這些正是讓網站默默搜不到的錯。

```yaml
- uses: lalawgwg99/seo-audit-skill@main
  with:
    url: https://your-site.example/
    min-score: "80"           # 可選，預設 80
    lang: zh                  # 可選：en | zh
    fail-on-fatal-cap: "true" # 可選
```

輸出：`score`、`report-path`（JSON 報告）。步驟摘要用白話寫
分數、門檻與致命問題。

## 把健檢框貼到你的網站

接案者貼兩行，訪客就能在你網站上測自己的站。免費免註冊、
沒有 cookie、沒有追蹤程式——框只負責帶著輸入的網址打開
健檢頁，健檢頁不儲存網址。

```html
<div data-auditgo-embed data-lang="zh" data-ref="your-name"></div>
<script async src="https://audit.taicalc.com/assets/embed.js"></script>
```

`data-lang` 選 `zh` 或 `en`；`data-ref` 填你的名字，會帶成
`utm_source`，之後分得出是誰帶來的。

## 定期重測

- **GitHub Actions**：把 `examples/github-actions/scheduled-audit.yml`
  複製進你的倉庫——每週自動健檢（網站或倉庫），分數下降或新 P0 自動開 issue。
- **憑證到期**：CLI `--ssl` 查 SSL 憑證到期日。

## 可選 Google 實測（用你自己的免費 key）

CLI 可以用**你自己的** key 加上 Google API 實測數據；網頁版不放
任何人的 key，維持靜態估計標註：

```bash
node bin/seo-audit.mjs https://example.com --pagespeed --zh      # Lighthouse 實驗室 + CrUX 真實使用者
node bin/seo-audit.mjs https://example.com --crux --zh           # 只看真實使用者 p75
node bin/seo-audit.mjs https://example.com --safe-browsing --zh  # 釣魚／惡意列管查詢
node bin/seo-audit.mjs https://example.com --dns-checks --zh     # SPF/DMARC（免 key）
```

- **PageSpeed Insights API**（`--pagespeed`）：Lighthouse 實驗室
  LCP/CLS/INP，明示實驗室性質。無 key 的共用配額幾乎總是耗盡
  （回 429），實務上需要 key。
- **CrUX API**（`--pagespeed` 內含，或 `--crux`）：過去 28 天真實
  Chrome 使用者 p75，與實驗室數據分開標示。流量太少回 404 時
  明說「訪客太少、Google 還沒有真實數據」，不當 0 分。
- **Safe Browsing Lookup API**（`--safe-browsing`）：命中列 P0，
  附清站＋Search Console 複查申訴下一步。**免費限非商業用途**，
  將來收費需改用 Google Web Risk。
- **SPF/DMARC**（`--dns-checks`）：Google DNS-over-HTTPS 查 TXT
  紀錄存在性，免 key，白話說明信件防偽。

免費 key 申請步驟（這三個 API 不用綁帳單）：
1. 開 Google Cloud Console，建立或選一個專案。
2. API 和服務 > 程式庫：啟用 **PageSpeed Insights API**、
   **Chrome UX Report API**、**Safe Browsing API**。
3. API 和服務 > 憑證 > 建立憑證 > API 金鑰。
4. 限制 key 用途：API 限制只勾上面三個 API。
5. 執行時帶 `--psi-key KEY`，或設環境變數 `GOOGLE_API_KEY`。
   key 絕不寫進報告或日誌。

規劃中（30 天判準後再做）：Search Console／GA4 授權整合。
本輪未實作，不猜流量。

## 全站健檢層

除了 SEO 分數，每份報告還包含：

- **體質判定 + 先改這三件**——白話講：先止血、先修、還是值得
  繼續投入。
- **P0/P1/P2 施工單**——SEO 與設計問題合併，依「影響 ÷ 預估
  工時」排序，每項附證據、修法、工時與驗證方式。網頁版可一鍵
  複製成貼給 AI 編輯器的規格包。
- **設計訊號**——字級、行高、響應式斷點、觸控目標宣告、固定
  寬度溢出風險、對比組合、首屏價值。網頁版是讀 HTML/CSS 的
  **靜態估計**（明標示，絕不假裝渲染過）。要真實量測，跑
  `bin/design-deep.mjs` 用你本機的 headless Chrome 量 390px 與
  1440px、存截圖、產 `metrics.json` 再匯入網頁報告。風格檢核
  （框中框、AI 模板味）可開關，永遠不進硬分數。
- **站型 + 變現閘門**——工具／內容／電商／占卜／旅遊／其他，
  追蹤偵測（GA4/GTM/AdSense/Cloudflare Web Analytics/分潤，
  含同源 JS 注入的標籤），以及附版位規則的變現路徑——但只有
  過閘門才給。沒過門檻，報告會說先補基本功、不顯示變現路徑。
  佣金數字永遠不寫死。
- **流量承接體質，不是流量猜測**——沒有你的 GA/Search Console
  授權，誰都看不到真實流量，所以報告改審網站能不能接住並
  量測流量。
- **爬全站**——網頁版抽樣 20 頁代表頁（sitemap 優先、遵守
  robots.txt、各區塊分散挑），本機 CLI `--crawl` 真爬全站（預設
  上限 500 頁）。報告給平均／最低分、最差頁面、最常見問題與
  影響頁數、全站合併去重的施工單。網頁抽樣明標抽樣，不假裝
  每一頁都查了。網頁版深度檢測（抽樣＋安全）免費，分享工具
  連結即解鎖（意圖解鎖、存瀏覽器），基本單頁檢測不用解鎖。
- **被動安全衛生分**——安全標頭（CSP、HSTS、防嵌入、nosniff、
  Referrer／Permissions-Policy）、HTTPS 跳轉、混合內容、表單
  傳送、Cookie 旗標、版本洩漏、已知漏洞 JS 函式庫版本、目錄
  列表、常見敏感路徑（`/.env`、`/.git/HEAD`、備份檔…）以內容
  特徵比對，SPA fallback 不會誤判外露；證據只寫路徑與狀態，
  絕不回傳內容。敏感檔案外露直接 P0 並封頂安全分。
- **Job 編號＋影響×工時矩陣**——每件修復編號 J01、J02…，報告、
  施工單、複製給 AI 的規格（整包／分段／逐項）共用同一編號；
  網頁結果有影響×工時矩陣圖（工時標估計）。每項附一句白話
  「不修會怎樣」，誠實不嚇人。
- **歷史 diff**——`--compare old.json new.json` 看分數變化與
  已修／新出現／仍存在；網頁版重測同網址也顯示差異（摘要只存
  你的瀏覽器）。
- **版型分組**——全站結果依網址模式分組（`/blog/[slug]`、
  `/tools/[slug]`），改版型一處修多頁，附每組問題與影響頁數。
- **客戶 PDF**——列印 CSS 零依賴，網頁報告可列印／存 PDF 寄
  客戶，免費無浮水印。
- **PageSpeed 可選實測**——CLI `--pagespeed` 給 Google PageSpeed
  Insights 的 LCP/CLS/INP，實驗室與真實使用者數據分清標示；
  網頁版維持靜態估計。無 key 配額小，免費 key 用 `--psi-key`
  或環境變數 `PSI_API_KEY`。
  **邊界：這是只看公開回應的被動衛生檢查，不等於滲透測試；
  沒查出問題不代表沒漏洞。**絕不主動試探注入／XSS／登入。

## 檢查什麼（SEO）

34 項計分檢查（另 2 項僅供參考），五個維度，每項附查到的證據：

| 維度 | 權重 | 檢查項目 |
|---|---|---|
| 可抓取與可索引 | 30 | HTTPS、HTTP 狀態、重導向鏈、canonical、robots meta、robots.txt、XML sitemap |
| 頁面結構與內容 | 25 | 標題、meta description、H1、標題階層、靜態內容深度、內部連結 |
| 效能與行動體驗 | 20 | HTML 抓取時間、HTML 大小、混合內容、viewport |
| 結構化資料與信任 | 15 | JSON-LD 有效性、結構化欄位完整度（商品／評價／影片）、評價標記、html lang、圖片 alt 覆蓋、語意地標 |
| AI 搜尋與社群就緒 | 10 | Open Graph、og:image、Twitter card、AI 搜尋爬蟲未被擋、JSON-LD 與可見文字一致、實體訊號（Organization/sameAs/作者）、FAQ 標記與可見文字一致 |

致命錯誤封頂總分（HTTP 4xx/5xx 或 noindex → 30、robots 擋
Googlebot → 35、無 HTTPS → 50、CSR 空殼 → 60）；例外是被
WAF/機器人防護擋下（401/403/429），那會不給分，而不是給一個
假的低分。AI 訓練爬蟲政策與 llms.txt 僅供參考（Google 官方表示搜尋不使用 llms.txt，其他 AI 工具可能讀，屬選配）。結構化檢查是幫機器理解頁面、符合複合式結果資格，不保證被 AI 引用。全站模式另報內鏈結構（孤兒頁、死路頁、hub 頁），是啟發式檢查，不是主題權重分數。不查 meta
keywords、關鍵字密度、文字比例這類灌水項目。

效能邊界講清楚：效能維度看的是 HTML 抓取時間、HTML 大小、
混合內容與 viewport 設定，不量 LCP、CLS 這類真實使用者體驗
指標——要看那些數字，請搭配 PageSpeed Insights。

通過拿滿分、警告拿一半、失敗零分。抓取路徑無法驗證的項目
排除計分並標示，絕不偷偷給分。施工單依遺失分數排序，第一項
就是最值得先修的。完整公式：[docs/architecture.md](docs/architecture.md)。

範例（真實檢測，2026-12-17）：`example.com` 得 **48/100**——
沒有 meta description、沒有 Open Graph、沒有 JSON-LD、沒有
sitemap、內容單薄。做得好的網站 85 分以上，95 以上才優秀。證據：
[evidence/](evidence/)。

## 為什麼再做一個 SEO 檢測器？

- **確定性，不是感覺。** Lighthouse 的 SEO 類別很淺；純 LLM 的
  檢測 skill 產出流暢但無法重現的報告。這個引擎是純程式：
  同一頁進、同分出，每個宣稱都綁一個抓到的值。
- **一個引擎到處跑。** skill、CLI、網頁與 Cloudflare 後端共用
  `src/audit-core.js`，抓到同一頁、同樣量測，就給同樣的分。
  但抓取路徑不同：走 CORS 代理備援時，載入時間與重導向次數
  量不到，那些檢查標 `unknown` 排除，總分可能不同——報告會
  講排除幾項；被 WAF 擋下（401/403/429）在任何入口都不給分。
- **agent 原生修復迴圈。** `--fix-plan` 產出依技術棧
  （WordPress/Next.js/Astro/Nuxt/Shopify…）調整的施工單，加上
  可複製貼上的 AI 修復提示；GitHub Actions 範本能在部署不小心
  上了 noindex 或擋了 Googlebot 時讓 CI 失敗。
- **對限制誠實。** 載入時間明標是粗略抓取量測，JS 渲染空殼在
  skill 裡會指出，無法驗證的檢查排除而不是用猜的。
- **CJK 友善。** 中日韓標題與描述用加權長度判斷，不拿拉丁字元
  數硬套；報告有英文與繁體中文。
- **可安全託管。** 後端擋內網/localhost/metadata 目標，限制
  重導向、時間與回應大小（[docs/architecture.md](docs/architecture.md)）。

## 自己部署一個檢測器

- **Cloudflare Pages**（推薦）：連上這個 repo，不用 build 指令，
  輸出目錄 `/`。`functions/api/audit.js` 讓頁面有真正的伺服器端
  抓取。
- **GitHub Pages**：在 `main` / 根目錄啟用 Pages。靜態版會呼叫
  上面的公開 Pages 後端，最後手段是公開 CORS 代理（那時載入
  時間排除計分，頁面會明說）。

## 變現

揭露講清楚：線上檢測器目前沒有放我們自己的推廣連結——
`assets/config.js` 裡每個推薦欄位都是空的，空欄位什麼都不
顯示。報告裡的變現路徑是依頁面訊號的判斷建議，附判斷依據，
不是量測事實。如果之後填入推廣連結，只會出現在對應缺口旁、
清楚標示，分數絕不因佣金調整。

免費診斷、付費交付：情境式推廣欄位（同上），加上深度審查
申請流程。計畫、揭露規則與 30 天驗證判準：
[docs/monetization.md](docs/monetization.md)。

## 在 CI 抓退步

[`templates/github-actions/seo-audit.yml`](templates/github-actions/seo-audit.yml)
是給你自己網站 repo 的 GitHub Actions 範本：複製到
`.github/workflows/seo-audit.yml`，每次部署成功（或手動輸入
網址）就自動檢測；分數低於門檻或踩到致命封頂，CI 就失敗——
「部署不小心上了 noindex／擋了 Googlebot／把頁面弄壞」這類
事故，在使用者發現前先被抓到。

## 測試

```bash
npm test
```

## License

MIT
