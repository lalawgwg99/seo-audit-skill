# 評分收緊校準報告 — 2026-12-17（v1.9.0）

起因：維護者 2026-12-17 13:29「評分，我看怎麼幾乎都是一百分，你打分數的那個標準可能要再嚴謹」。

## 改前分布（2026-12-17 13:3x 本機 CLI 實測，同一引擎）

| 站 | SEO | 設計 | 安全 |
|---|---|---|---|
| seo-audit-skill.pages.dev（自家） | 100 | 100 | — |
| taicalc.com | 100 | 100 | — |
| yiwen64.com | 100 | 100 | — |
| nighttable78.pages.dev | 100 | 86 | — |
| jazzhome.pages.dev | 100 | 100 | — |
| fungo365.com | 100 | 100 | — |
| example.com | 55 | 70 | — |
| wikipedia.org | 75 | 93 | — |
| bbc.com | 84 | 25 | — |
| neverssl.com | 67 | 67 | — |

問題診斷：多數檢查是「有/沒有」二元題（有 canonical、有 OG、有 JSON-LD 就滿分），
照清單做滿的站全部 100，分數失去區分度；設計靜態檢查只有 7 項計分，也容易滿分；
安全標頭「有 CSP 就 pass」，放行 unsafe-inline 也照樣滿分。

## 收緊原則

不為了壓分亂扣：每項收緊都有依據（Google 官方建議、WCAG、業界常識），
證據欄寫明新門檻。目標分布：一般站 60–85、做得好 85–95、真正優秀 95+、滿分極少。
致命封頂（noindex/4xx→30、擋 Googlebot→35、無 HTTPS→50、空殼→60）維持。

## SEO 門檻變更

| 檢查 | 改前 pass | 改後 pass | 依據 |
|---|---|---|---|
| canonical | 有且可解析 | 必須指向自己（self-referencing）；指向別頁 warn | canonical 指向別頁等於請 Google 索引那一頁 |
| robots.txt | 有檔案 | 有檔案且含 Sitemap: 行 | Google 建議在 robots.txt 宣告 sitemap |
| title | 有效長度 12–70 | 24–64（約英文 30–60 字元／中文 15–30 字） | 太短浪費版位、太長被截斷或改寫 |
| meta description | 有效長度 60–180 | 90–170（約英文 70–160／中文 50–80） | 同上 |
| 標題階層 | 不跳級 | 不跳級且至少 2 個 H2 | 只有 H1 沒有章節結構 |
| 內容深度 | ≥300 字 | ≥600 字；250–599 warn | 想被搜到的頁面內容要夠回答問題 |
| 內部連結 | ≥5 | ≥10；3–9 warn | 首頁/入口頁應連出主要頁面 |
| 載入時間 | ≤2500ms | ≤2000ms；warn ≤4000 | 單次冷抓取仍留噪音空間 |
| HTML 大小 | ≤150KB | ≤100KB；warn ≤300KB | 輕量頁面門檻 |
| viewport | width=device-width | 再加 initial-scale | 標準寫法 |
| JSON-LD | 有且可解析 | 可解析且至少 2 種 type；單一 type warn | WebSite+Organization/Breadcrumb 等組合才完整 |
| 圖片 alt | 100% 有 alt；無圖 pass | ≥95% 且空 alt ≤30%；無圖改 unknown 不送分 | 空 alt 過多等於沒寫；無圖不該拿免費分 |
| 語意地標 | ≥3/4 | 4/4；2–3 warn | header/nav/main/footer 齊全 |
| og:image | 有圖 | 有圖且宣告 width≥1000、height≥500 | LINE/FB/X 大圖預覽需宣告尺寸 |
| twitter:card | 缺 = warn | 缺 = fail | X 分享卡基本配備 |
| 等級 | A≥90、B≥80 | A≥95、B≥85、C≥70、D≥55 | 90 分不再叫優秀 |

新增計分檢查（分數在維度內重新配平，維度總分不變）：
- 連結文字品質（內容維度 2 分）：空連結/「點這裡」比例 ≤10% pass、≤25% warn。
- 圖片尺寸 width+height（效能 3 分）：≥90% pass、≥50% warn（防 CLS 版面跳動）。
- Script 重量（效能 3 分）：外部 script ≤10 且 inline JS ≤50KB pass；≤25/≤150KB warn。
- Favicon（結構化 2 分）：有 rel=icon 才 pass。

## 設計門檻變更

- 行距：pass 1.4 → 1.5（WCAG 文字間距建議），warn 1.35–1.5。
- 響應式：pass 需至少 2 個不同寬度斷點＋viewport；只有 1 個斷點 warn。
- 渲染小字比例：pass ≤10% → ≤5%，fail >25% → >15%。
- 渲染對比：壞配對 >10 組 fail → >5 組 fail。
- 新增：大標題字級（H1 ≥26px pass、20–25 warn）；配色數量（CSS 不重複色碼 ≤14 pass、15–24 warn、>24 fail）。

## 安全門檻變更

- CSP：缺 = warn → fail；有但 script 來源放行 unsafe-inline/unsafe-eval = warn（XSS 防護大打折扣）。
- HSTS：缺（https 站）= warn → fail；pass 需 max-age ≥180 天且 includeSubDomains，弱設定 warn。
- Cookie：全部 cookie 都缺安全旗標 = fail（原 warn）。

## 改後分布（同批站，本機 CLI 實測）

| 站 | SEO 改前→改後 | 設計 改前→改後 | 安全（改後） |
|---|---|---|---|
| seo-audit-skill.pages.dev | 100 → 94 | 100 → 88 | 100 |
| taicalc.com | 100 → 95 | 100 → 86 | 83 |
| yiwen64.com | 100 → 96 | 100 → 88 | 97 |
| nighttable78.pages.dev | 100 → 88 | 86 → 78 | 80 |
| jazzhome.pages.dev | 100 → 96 | 100 → 75 | 80 |
| fungo365.com | 100 → 98 | 100 → 100 | 97 |
| example.com | 55 → 48 | 70 → 70 | 70 |
| wikipedia.org | 75 → 73 | 93 → 83 | 73 |
| bbc.com | 84 → 78 | 25 → 36 | 87 |
| neverssl.com | 67 → 62 | 67 → 67 | 70 |

（BBC 設計分上升是新增檢查項改變分母，非放寬；其餘設計門檻皆收緊。）

## 自家站被新標準抓到的真問題（不放寬標準遷就自己）

- 本站（94/88/100）：內部連結 <10、JSON-LD 只有 1 種 type、og:image 未宣告尺寸。
- TaiCalc（95/86/83）：meta description 偏短、HTML >100KB、缺語意地標；安全缺 CSP、HSTS 弱、缺 frame/permissions 標頭。
- 易問（96/88/97）：HTML >100KB、部分圖片缺尺寸、og:image 未宣告尺寸；CSP 放行 unsafe-inline。
- Arcana（88/78/80）：內容偏薄、內鏈少、圖片缺尺寸、JSON-LD 單一 type、alt 多為空、缺地標。
- Home365（96/75/80）：script 偏多、JSON-LD 單一 type；設計配色/標題字級被扣。
- FunGo365（98/100/97）：缺地標、og:image 未宣告尺寸；CSP 放行 unsafe-inline。

修不修各站由各頻道決定；標準不因自家站掉分而放寬。
