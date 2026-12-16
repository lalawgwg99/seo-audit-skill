# 競品優點盤點 → 護城河路線（2026-12-17）

研究方法：GitHub 倉庫頁與 raw README 原文、官網公開頁與定價頁，2026-12-17 實查。
星數為當日倉庫頁/API 顯示值；檢查數為各專案自述，未逐項驗證其檢查品質。
只學功能概念，不抄程式碼；授權欄標明不可抄者。

我們的現況基準（對照用）：26 項計分檢查＋2 項僅資訊（`src/audit-core.js` CHECK_DEFS）、
設計訊號、安全被動檢查、站型分類、網頁抽樣 20 頁／CLI `--crawl` 500 頁、
P0/P1/P2 施工單＋AI 改碼規格、分享解鎖、零依賴、繁中原生、$0。

---

## 1. 競品表

### 開源 Skill / CLI

| 競品 | 星數（12-17 實查） | 授權 | 核心優點功能（證據） | 弱點 |
|---|---|---|---|---|
| AgriciDaniel/claude-seo | 36,022 | MIT | 30 sub-skills＋20 agents、GEO/E-E-A-T/本地/電商全覆蓋；`seo-drift` SQLite 快照監測；Google APIs（GSC/PageSpeed/CrUX/GA4）自帶 key；PDF/HTML/Excel 報告；4,773 tests 徽章（README） | LLM 判斷為主、不可重現；需 Claude Code 付費方案；一次跑 10–15 分鐘；英文為主；無網頁版、無設計/安全/變現層 |
| seo-skills/seo-audit-skill（SEOmator 引擎） | 1,258 | MIT | 自述 398 規則/20 類（repo 描述寫 332，README 寫 398，兩處不一致）；Playwright 真渲染 CWV（LCP/CLS/FCP/TTFB/INP）；raw vs rendered DOM 比較；跨頁分析（canonical 鏈/迴圈、hreflang 互惠、孤兒頁、重複內容）；SQLite 歷史＋`compare --trend`；MCP server；CI exit codes 與 score gate；「量不到就明說」誠實標示；Electron 桌面版 | 需裝 Chrome/Playwright 與 npm 依賴，非零依賴；英文；無繁中/CJK 校準；無設計美感訊號與變現判斷；規則多但單項深度未驗證 |
| JeffLi1993/seo-audit-skill | 799 | MIT | Script＋LLM 雙層；Basic/Full 兩級；Full 含 PageSpeed（需自帶 key）、sitemap 目錄盤點（依目錄分頁型）、staging 子網域誤索引偵測、404/soft-404 區分、hreflang 互惠與 x-default、Schema 必填欄位驗證、E-E-A-T 信任頁存在性；HTML 報告；中英 README | 單頁為主、無全站爬取彙總；LLM 語意判斷不可重現；Full 無 key 直接停；無網頁版/設計/安全 |
| southwellmedia/seo-audit | 59 | MIT | 客戶可直接寄的 PDF 提案（品牌色擷取、競品矩陣、關鍵字 4 層意圖）；findings.json 結構化、可重渲染/半年後對照；每項標 measured/observed/estimated；PageSpeed 真實使用者數據；AI 引用檢查 | Agency 銷售導向、LLM 生成內容多（關鍵字/策略不可重現）；需 Python 套件；英文；無網頁版 |
| jakezward/seo-audit-skill | 23 | CC BY-NC-SA 4.0（**不可商用、不可抄**） | 18 skills；repo 描述宣稱 480 checks（README 未提此數，無法核實）；四件套交付（投影片式 HTML 報告＋9 分頁試算表＋可勾選 fix list＋fix prompt，Job 編號 J01… 互相連結）；GSC/GA4 洞察技能群（striking distance、CTR leak、content decay、cannibalization、traffic drop）；「跳過的檢查明說、不編數字」；影響×工時矩陣圖 | 星數低、新專案；CC BY-NC-SA 限制商用；需 Python（openpyxl/pillow 選用）；深度洞察依賴付費 Onsite MCP；英文 |
| wonfull888/seo-audit | 28 | MIT | 自述 92 檢查（技術 29/頁面 27/E-E-A-T 33/本地 3）；PageSpeed API CWV（免費配額 25,000/日）；站型分類 Top-2＋信心分數＋可解釋附錄；中英（簡中）報告；P0/P1/P2 | 純 SKILL.md＋references、無確定性引擎（LLM 照清單跑，不可重現）；簡中非繁中；無網頁版/CLI 引擎；E-E-A-T 33 項多為主觀 |
| johnakande/Agentic-AI-SEO-Skill | 1 | MIT | 24 specialist 指令；每項建議附 observation＋falsifiability check＋leading indicator；drift baseline/compare/history；先判事業型再跑對應檢查；GEO/AEO/local/ecommerce/hreflang/github repo SEO | 星數 1、未經市場驗證；純 Markdown 指令、LLM 執行；英文 |
| g-battaglia/mcp-seo | 2 | **AGPL-3.0（不可抄碼）** | 21 CLI 指令＋18 MCP tools 同一引擎；Playwright 渲染；結構化 JSON（Pydantic）＋Markdown；圖片檢查（alt/lazy/尺寸/格式）、標頭檢查（快取/壓縮/重定向鏈）、無障礙評分；pip 安裝 | 星數 2；AGPL；需 Python＋Chromium；英文；無繁中/設計/變現 |

### 網頁版 / 商業化

| 競品 | 定價（12-17 官網） | 核心優點功能（證據） | 弱點 |
|---|---|---|---|
| AuditMe（auditme.dev） | 免費 1 次/日；報告 US$25；專家 US$150；Agency US$49/月 | 網頁貼網址即檢、免註冊；自述 16 類、158 項適用檢查（範例 109/158）；「不適用類別排除不計分」誠實標示；CWV＋AI readiness；MCP/IndexNow/WordPress 整合；PDF 報告（免費版浮水印） | 英文；免費限 1 次/日；付費牆擋 PDF；無繁中/設計/安全/變現判斷；檢查品質未驗證 |
| SEOFix（seofix.ai） | US$39/月起（依爬取頁數計價） | **依 page template 分組問題**（一個 template 修好全站同型頁）；每組給 exact fix＋範例 URL＋影響頁數；copy fix prompt 給 agent；REST API＋MCP（get_templates）；週監測、health 變化；大站爬取（範例 34,512 頁） | 全付費（免費只給 top 3）；英文；無設計/安全/繁中；需帳號 |
| SEOAgent（seoagent.com） | Skill 免費；Autopilot US$79/站/月 | 免費 skill 在自己 repo 內直接改（diff 審核）；付費雲端接 GSC 量測＋關鍵字/競品研究＋週摘要＋修復佇列；「幫你修」而非只檢測；MCP connector | 付費貴；英文；綁 repo 工作流、一般站長用不了；無設計/安全；內容生成品質不可重現 |
| SEOmator SaaS（seomator.com） | Free；US$49/99/249/月 | AI SEO Manager 定位：關鍵字＋AI prompt 追蹤、GSC 診斷、agent 擬修復待批准、發佈到 Webflow；credits 計價透明；免費開源引擎引流 | B2B SaaS 導向、貴；英文；與開源引擎是兩個產品（一致性不如我們）；無繁中/設計/安全 |

### 外部分析宣稱核實結果

- claude-seo「約 3.6 萬 star、30+ sub-skills、20 agents」：**屬實**（36,022 星，README 自述 30/20）。
- jakezward「18 skills、最多 480 項檢查」：18 屬實；480 只出現在 repo 描述、README 未提，**無法核實**；且授權是 CC BY-NC-SA 非寬鬆授權，外部分析未提。
- JeffLi1993「約 800 star、PageSpeed 整合、Full 需 key」：**屬實**（799 星）。
- wonfull888「92 項、中英、有 CWV」：**屬實**（自述 92；中文為簡體）。
- SEOmator「約 400 條規則、真瀏覽器 CWV、Electron＋CLI＋Skill」：大致屬實，但 repo 描述寫 332、README 寫 398，**數字自相矛盾**。
- johnakande「24 sub-skills」：自述屬實，但星數僅 1，外部分析未提其未經驗證。
- mcp-seo「21 指令、headless 渲染」：屬實；外部分析未提 **AGPL** 授權。
- southwellmedia「PDF 提案」：屬實。
- AuditMe / SEOFix / SEOAgent / SEOmator SaaS 定位描述：大致屬實，定價如上表。

---

## 2. 值得參考的功能清單

標記：採納＝照概念做；改造後採納＝結合我們定位改版；不做＝明確放棄。
工時為單人（代理）粗估，含測試與文件。

| 功能 | 來源 | 判定 | 理由 | 工時 | $0/誠實 |
|---|---|---|---|---|---|
| PageSpeed Insights 可選路徑（CLI 自帶 key，LCP/CLS/INP 實測＋CrUX 真實使用者數據） | JeffLi1993、wonfull888、southwellmedia、claude-seo | **採納** | 最大缺口；PSI 免費配額大；網頁版維持靜態估計標註，CLI 才給實測，分工誠實 | 4–6h | $0（使用者 key）；標來源與 lab/field 區別 |
| 歷史快照＋diff/trend（兩份 JSON 比對：分數變化、新問題、已修問題） | SEOmator compare、claude-seo drift、johnakande drift | **採納** | 施工單驗證閉環的另一半：改完重跑看差異；純本地檔案零成本；回訪理由 | 3–4h | $0；同引擎可重現 |
| 依 template/路徑型分組問題（/blog/[slug] 型問題合併計數＋範例 URL） | SEOFix | **改造後採納** | 我們已有全站彙總「最常見問題＋影響頁數」，再依 URL 路徑模式分組就是 template 版；改一處修全站的說法對接案者最有感。改造：不需帳號、抽樣版也做、附「改哪個檔案/元件」的改碼規格 | 4–6h | $0 |
| MCP server（stdio，暴露 audit/crawl/compare 工具） | SEOmator、mcp-seo、SEOFix、AuditMe | **採納** | 讓任何 agent 直接呼叫我們引擎，是 skill 之外的第二入口；零依賴手寫 JSON-RPC over stdio 可行（不引 SDK 守零依賴，或評估 SDK 體積後決定） | 4–8h | $0 |
| 客戶 PDF 報告（品牌色、封面、白話摘要） | southwellmedia、AuditMe、claude-seo | **改造後採納** | 接案者願分享/回訪的理由；改造：瀏覽器列印 CSS 產 PDF（零依賴、不用 reportlab），繁中版式，免費不加浮水印（對手加浮水印，我們反著做） | 3–5h | $0 |
| Job 編號串連交付物（施工單/報告/改碼規格共用 P0-01 編號） | jakezward | **採納** | 小成本大專業感；改碼規格引用編號，AI 修完可逐項回報 | 1–2h | $0 |
| 影響×工時矩陣圖（報告內視覺化優先序） | jakezward fix-order slide | **採納** | 我們已有工時估計與嚴重度，畫成圖幫理解（守白話＋圖片原則） | 2–3h | $0；工時標估計 |
| Schema 深度驗證（必填欄位、巢狀、型別衝突、與可見內容一致） | JeffLi1993、claude-seo | **改造後採納** | 現有 json-ld 只查存在與可解析；加常見型別（Article/Product/FAQ/LocalBusiness/Organization）必填欄位表，純規則可重現。改造：欄位表附官方文件來源、繁中白話說明缺哪欄會怎樣 | 4–6h | $0 |
| hreflang 互惠驗證（對稱性、BCP47、x-default、canonical 對齊） | JeffLi1993、SEOmator、claude-seo | **採納** | 台灣站常有中英雙語，做錯很常見；純抓取驗證可重現 | 3–4h | $0 |
| 跨頁一致性（canonical 鏈/迴圈、重複 title/H1、孤兒頁、sitemap vs 實際狀態） | SEOmator cross-page | **採納** | 全站抽樣已有資料，彙總層加規則即可；孤兒頁需內鏈圖，抽樣版標明邊界 | 4–6h | $0；抽樣邊界明寫 |
| 內鏈分析（入鏈數、錨文字、重要頁入鏈不足） | mcp-seo links、SEOAgent | **改造後採納** | 現有 internal-links 只數數量；改造：結合站型判「錢頁」（商品/服務/報名頁）入鏈是否太少，給具體補鏈建議 | 3–5h | $0 |
| 圖片深度檢查（檔案大小、尺寸 vs 顯示尺寸、格式、lazy、alt 品質） | mcp-seo images、SEOmator per-asset | **採納** | alt 已有；加 HEAD 查大小、格式偵測；顯示尺寸需渲染，CLI design-deep 合併 | 3–4h | $0 |
| 重定向鏈細查（跳數、迴圈、meta/JS redirect、http→https→www 一致性） | SEOmator、JeffLi1993 canonicalization | **採納** | 現有 redirects 較粗；細查便宜且證據明確 | 2–3h | $0 |
| 404/soft-404/staging 誤索引偵測 | JeffLi1993 | **採納** | 台灣接案常見事故（測試站被索引、404 回 200）；規則明確 | 2–3h | $0 |
| sitemap 目錄盤點（依目錄分頁型＋數量＋範例） | JeffLi1993 | **採納** | 讓站長一眼看懂自己站結構；抽樣分層也可借力 | 2–3h | $0 |
| E-E-A-T 信任訊號（About/Contact/Privacy/Terms 存在＋可達、作者/日期標示） | JeffLi1993 trust pages、wonfull888 | **改造後採納** | 只查可驗證的存在性與可達性，不打主觀 E-E-A-T 分；繁中站常見頁名（關於我們/聯絡我們/隱私權政策）對照表是台灣版改造 | 2–4h | $0；誠實：只報事實不評權威 |
| GEO/AEO 檢查（AI bot 存取、llms.txt、語意 HTML、可引用段落結構） | 全體競品 | **改造後採納** | 已有 ai-search-bots/llms-txt/jsonld-visible；加 FAQ 結構、定義句、表格/清單密度等可驗證訊號，標 experimental、不宣稱「被引用機率」 | 3–5h | $0；不灌水 |
| 本地 SEO（LocalBusiness schema、NAP 一致、營業時間） | claude-seo、wonfull888、johnakande | **改造後採納** | 台灣在地店家多；只查 schema 與頁面 NAP 一致性，不查 Google 商家檔案排名（無資料不猜） | 3–4h | $0 |
| 監測排程範本（GitHub Actions 定期抽樣＋分數下降開 Issue） | SEOmator CI gate、SEOFix weekly、claude-seo drift | **採納** | 已有 Actions 範本，延伸即可；使用者自己跑、零成本；回訪與星數理由 | 2–3h | $0 |
| CI score gate（exit code、門檻設定） | SEOmator | **採納** | CLI 加 `--fail-under` 等旗標，工程師愛用 | 1–2h | $0 |
| 站型分類信心分數＋可解釋附錄 | wonfull888 Top-2 | **採納** | 我們有站型分類，加 Top-2 與訊號證據更可信 | 2–3h | $0 |
| 每項建議附 falsifiability/驗證方式 | johnakande | **採納** | 施工單已有驗證方式欄，補「怎麼知道改錯了」一句即可 | 1h | $0 |
| GSC/GA4 洞察（striking distance、CTR leak、decay） | jakezward、SEOAgent、claude-seo | **不做（現階段）** | 需 OAuth 與資料授權，第二階段已定案；先做不需授權的 | — | 守誠實：無授權不猜流量 |
| 關鍵字研究/競品內容生成/自動寫文章 | SEOAgent、SEOmator SaaS、southwellmedia | **不做** | 偏離檢測定位、LLM 生成不可重現、成本與品質風險 | — | — |
| AI 引用追蹤（查 ChatGPT/Perplexity 引誰） | SEOmator SaaS、southwellmedia | **不做** | 需付費資料源或爬 AI 介面，$0 做不到誠實版 | — | — |
| Electron 桌面版 | SEOmator | **不做** | 維護成本高，網頁版已覆蓋一般使用者 | — | — |
| 檢查數量競賽（300–480 項） | SEOmator、jakezward | **不做** | 定位是精準可重現；灌水檢查傷害信任 | — | 誠實原則 |
| 付費牆/浮水印 PDF/限次免費 | AuditMe、SEOFix | **不做** | 維護者定案分享免費解鎖、不提費用；反著做是差異化 | — | — |

---

## 3. 護城河論述

### 別人拷貝不走的

1. **繁中/CJK 校準數據**：title/meta 長度、內容長度、CTA 詞彙、信任頁頁名、站型訊號，全部用台灣真實站校準過（誤判修復紀錄、12 站校準報告）。英文競品加翻譯也得不到這批數據；簡中競品（wonfull888）用詞與站型生態不同。
2. **台灣站型與變現知識**：站型分類＋變現閘門（未達標先別變現）＋台灣通路/聯盟生態判斷，是本地知識資產，不是通用檢查表。
3. **公開誤判校準與誠實邊界**：校準報告、量不到明說、抽樣邊界、WAF 不給分——信任是累積的，競品抄文案抄不到紀錄。
4. **設計＋安全＋SEO 三合一**：競品清一色純 SEO（SEOmator 有安全標頭但無設計訊號與變現判斷）。少框設計量測（390/1440）＋被動安全＋變現閘門的組合，目前無直接對手。
5. **分享解鎖飛輪**：深度檢測分享免費解鎖，對手是付費牆/限次；我們的獲客成本結構不同，分享本身就是推廣，且量測已埋。
6. **施工單驗證閉環**：P0/P1/P2＋證據＋工時＋驗證方式＋改碼規格＋（待補）diff 重跑驗證。競品給 fix prompt 的多，但「改完自動驗證有沒有真的修好」沒人做完整。
7. **零依賴單一引擎一致性**：CLI/網頁/Skill/（待補）MCP 同一引擎同分數；競品多為 LLM 照清單跑（不可重現）或多產品不同引擎。SEOmator 開源引擎與 SaaS 就是兩套。

### 把參考功能改造成護城河的做法（不是照抄）

- **PageSpeed** → 不只給分：把 CWV 實測與我們的設計訊號對照（LCP 大圖＋手機字太小一起講），繁中白話解釋「慢在哪、改哪一張圖」，並標 lab/field 與量測時間。
- **Template 分組** → 結合站型：分組後標「這組是商品頁/文章頁，改版型一處修 N 頁」，改碼規格直接指向版型檔概念，給接案者報價工時依據。
- **PDF 報告** → 繁中客戶版：封面白話結論、三科分數、P0 三件、工時估計，免費無浮水印；接案者寄給客戶時順便幫我們推廣（報告尾留工具連結，誠實揭露）。
- **歷史 diff** → 驗證閉環：施工單每項修完重跑，diff 自動勾銷已修項、標新問題；這是「健檢→施工→驗收」完整鏈，競品只有前兩段。
- **MCP server** → 繁中工具描述＋三科一次回傳，讓台灣開發者的 agent 直接用；同時是被其他 skill 目錄收錄的入口。
- **Schema/hreflang/E-E-A-T** → 台灣版規則表：LocalBusiness 台灣地址/電話格式、信任頁繁中頁名、hreflang zh-TW 常見錯誤（寫成 zh-tw/zh_Hant 等）專門抓。
- **監測排程** → 範本內建繁中 Issue 模板＋分數下降白話說明，台灣站長貼上就能用。

護城河一句話：**別人賣檢查數量與付費牆，我們賣台灣站長看得懂、改得動、驗得回來的繁中三科健檢，而且分享就免費。**

---

## 4. 優先序路線（未來 30 天，配合 2027-01-16 判準）

判準：完成檢測 ≥300、星 ≥30 或回饋 ≥5、分享解鎖 ≥50。
排序原則：先做能直接推判準的（分享理由、回訪理由、星數理由），再補深度。

| 順序 | 項目 | 工時 | 對判準幫助 |
|---|---|---|---|
| 1 | Job 編號串連＋影響×工時矩陣圖 | 3–5h | 報告專業感↑→分享解鎖↑、回饋品質↑ |
| 2 | 歷史 diff（CLI compare＋網頁前後對照強化） | 3–4h | 回訪重測→檢測次數↑；驗證閉環差異化 |
| 3 | Template/路徑分組問題 | 4–6h | 深度檢測價值↑→分享解鎖↑（解鎖才看得到全站分組） |
| 4 | 繁中客戶 PDF（列印 CSS） | 3–5h | 接案者分享/寄客戶→檢測與解鎖↑ |
| 5 | PageSpeed CLI 可選路徑 | 4–6h | 補最大缺口→星數/回饋↑（開發者族群） |
| 6 | MCP server（stdio） | 4–8h | 新入口→星數↑、被目錄收錄機會 |
| 7 | 監測排程範本＋CI gate | 3–5h | 星數↑（工程師）、長期回訪 |
| 8 | Schema 深度驗證（台灣常見型別） | 4–6h | 檢測可信度↑ |
| 9 | hreflang 互惠＋404/soft-404/staging 偵測 | 5–7h | 台灣雙語站/接案事故覆蓋 |
| 10 | 跨頁一致性（canonical 鏈、重複、孤兒頁） | 4–6h | 全站深度↑→解鎖價值↑ |
| 11 | 圖片深度＋重定向鏈細查 | 5–7h | 效能說服力↑ |
| 12 | E-E-A-T 信任頁（繁中頁名）＋本地 SEO NAP | 5–8h | 台灣在地站覆蓋 |
| 13 | GEO 可驗證訊號擴充＋站型信心分數 | 5–8h | AI 搜尋話題熱度、信任↑ |
| 14 | sitemap 目錄盤點＋內鏈錢頁分析 | 5–8h | 報告好懂度↑ |

每日優化一天一件，30 天約可完成前 10–12 項（含誤判修復穿插）。
第 1–4 項直接服務分享解鎖與回訪，應在推廣分享文發出前後優先完成；
第 5–7 項服務星數與開發者口碑。
