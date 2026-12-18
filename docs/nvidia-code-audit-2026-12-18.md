# NVIDIA 大模型程式碼審查報告（2026-12-18）

離線批次審查，只審查回報，未改任何程式。

## 方法

- 模型：NVIDIA Build 免費端點。先試階躍 `stepfun-ai/step-5-preview`（ping 通，但整批審查推理吃滿 8000 tokens 無正文、或約 270 秒被伺服器斷線）、GLM／MiniMax（斷線）、Qwen（推理吃滿）。最終由 `nvidia/nemotron-3-ultra-550b-a55b` 完成全部批次。
- 範圍：`src/audit-core.js`、`src/security.js`、`src/design-signals.js`、`functions/api/`、`src/fetch-audit.js`、`src/repo-audit.js`、`assets/app.js`、`assets/share-text.js`、`assets/config.js`、`src/autofix.js`、`bin/autofix.mjs`、`bin/seo-audit.mjs`（審查基準 v1.12.1；審查期間 repo 已進 v1.13.0，下表關鍵項已在現行 HEAD 複查仍存在）。
- 模型共提出約 121 項指控。逐項對照原始碼核實、能重現的寫最小重現實跑。結論：**確認屬實約 20 項**（下表），其餘多為已知限制、刻意設計、或不屬實（文末舉例）。模型嚴重度普遍灌水，下表嚴重度為核實後重訂。

## 確認屬實（依優先序）

### P1

| 問題 | 位置 | 證據 |
|---|---|---|
| 倉庫深度檢測對 README 裡的任意網址直接發 HEAD，未經 `validateUrl`：私有 IP、localhost、redirect 都不擋，盲 SSRF／內網探測 | `src/repo-audit.js:439` | 程式碼直讀：`fetchImpl(url, {method:"HEAD"})`，url 來自 README regex 擷取，無任何驗證 |
| autofix `--pr` 用 `git add -A`：使用者 repo 裡未追蹤檔（含 `.env`、未完成改動）會被一起 commit 並 push 到遠端分支 | `bin/autofix.mjs:117` | 程式碼直讀；應只 add `plan.changes` 的路徑 |
| IPv6 link-local 只擋 `fe80:`，`fe81::1`–`febf::`（fe80::/10）放行；198.18.0.0/15 等保留段也未擋 | `src/fetch-audit.js:42` | 重現：`isPrivateIp('fe81::1') === false`，`validateUrl('http://[fe81::1]/')` 放行 |
| 訂閱上限計數用 `kv.list({prefix:"sub:"})` 未處理分頁，超過 1000 筆後計數偏低、`MAX_PER_EMAIL` 可繞過 | `functions/api/subscribe.js:100` | 程式碼直讀，無 cursor 迴圈 |
| 真渲染小字檢查中文證據門檻寫錯：程式與英文是 ≤5% 合格／>15% 太多，中文寫 ≤10%／>25%，使用者看到的門檻與實際判定不符 | `src/design-signals.js:1182` | 程式碼直讀三方對照 |
| Bootstrap 4.0–4.2 未被判過舊（註解明寫 4.3.1 之前有 XSS，判斷式只處理 3.x） | `src/security.js:82` | 重現：`oldLibraryFindings` 對 bootstrap-4.0.0 回空陣列（核實時發現） |

### P2

| 問題 | 位置 | 證據 |
|---|---|---|
| 混合內容檢查漏無引號屬性 `<img src=http://…>` | `src/security.js:142`、`src/audit-core.js:454` | 重現：回 pass |
| 敏感檔簽名漏判：`.env` 只有一行鍵值不算外露；`wp-config.php.bak` 無 `<?php` 標籤不算 | `src/security.js:48,56` | 重現：兩者 `sensitiveSignature` 皆 false |
| robots.txt 萬用字元只處理尾部 `*`，`Disallow: /*.pdf$` 這類中段萬用不匹配，會誤判 AI 爬蟲未被擋 | `src/audit-core.js:244` | 重現：`robotsBlocked(...,'/a.pdf') === false` |
| 連結文字檢查的 regex 遇到屬性值含 `>`（如 `title="a>b"`）整條連結漏抓 | `src/audit-core.js:379` | 重現：link-text 變 unknown「no links」 |
| 配色檢查只認 hex，`rgb()`／`hsl()`／命名色全漏；全用 rgb 的站變 unknown 不計分 | `src/design-signals.js:1002` | 重現：rgb-only CSS 回 unknown |
| 觸控檢查不認 `select`／`textarea`，小尺寸下拉選單漏報 | `src/design-signals.js:575` | 重現：select/textarea 20px 仍 pass |
| `appliesOnPhone` 不看 `max-width`，`@media (max-width:320px)` 的規則在 390px 判定時被當成生效，誤報 | `src/design-signals.js:625` | 重現：max-320 規則觸發 touch fail |
| `lengthToPx` 把 `%` 一律以 16px 換算（檔頭註解還寫 % 回 null，前後矛盾） | `src/design-signals.js:202` | 程式碼直讀 |
| `readCapped` 無串流時的 fallback 先整包讀入再截斷，大小上限失效（僅非標準 fetch 環境） | `src/fetch-audit.js:74` | 程式碼直讀 |
| autofix 跟隨 symlink：clone 來的 repo 若 `index.html` 是指向 repo 外的 symlink，`--apply` 會寫穿到目標檔；`collect` 也無檔案大小／深度上限 | `bin/autofix.mjs:52,105` | 程式碼直讀（`statSync`／`writeFileSync` 皆跟隨 symlink） |
| PK 圖卡下載 `a.click()` 後立即 `revokeObjectURL`，部分瀏覽器可能下載失敗（同檔 `download()` 有延遲 5 秒，此處沒有） | `assets/app.js:1514` | 程式碼直讀對照 |
| 深度檢測按鈕會覆寫使用者剛改的輸入網址，回到上次檢測的站 | `assets/app.js` deep-cta handler | 程式碼直讀 |
| autofix 分支名只到日期，同日第二次 `--pr` 直接失敗 | `bin/autofix.mjs:113` | 程式碼直讀 |
| `unifiedDiff` LCS 是 O(N×M) 記憶體，大型 HTML 檔 diff 可能 OOM | `src/autofix.js:241` | 程式碼直讀 |
| JSON-LD 名稱與可見文字比對：中文無空格名稱切不出 token，可見文字有空格時誤判 warn | `src/audit-core.js:550` | 程式碼直讀 |
| inline script 重量過濾 JSON-LD 只看標籤前 120 字元，type 屬性靠後時誤算重量 | `src/audit-core.js:494` | 程式碼直讀 |

## 已知限制／刻意設計（模型提出、非 bug）

- 分享解鎖只靠 localStorage、誠信制：站上已明示，設計如此。
- 速率限制與倉庫快取為 per-isolate 記憶體：註解已明示 best-effort。
- Worker 端無 DNS 解析檢查、CLI 端 DNS 檢查有 TOCTOU：文件已載明限制。
- 設計靜態檢查的覆蓋邊界（對比只看同規則配對、溢出降級為 info、聚類貪婪演算法）：皆為明示的靜態估計取捨。
- 訂閱寄信通道未設定時 pending 訂閱有 24 小時 TTL 且不佔額度、訊息有明講：非模型所稱永久卡住。

## 不屬實舉例（核實後否決）

- 「canonical 帶 query 會誤判 warn」：`norm()` 只比 origin+pathname，重現為 pass。
- 「`compareInfo` 跨檢測不清除」：每次檢測 `rememberScore` 開頭即清。
- 「`is-locked` 加了又無條件移除」：移除只在已解鎖時。
- 「autofix 命令注入」：全程 `execFileSync` 參數陣列、無 shell，target 有 regex 過濾。
- 「CLI 任意檔案讀取 P0」：本機 CLI 讀使用者自己指定的報告檔，非漏洞。
- 「img alt 注入 XSS」：`escAttr` 已逃逸引號與 `<`。
- 「autofix 無 head 非冪等」：重現第二跑零變更。
- 「分享連結 javascript: 協議」：finalUrl 經 encodeURIComponent 進自家站 query，非 href。
- 「r-touch reduce 空陣列拋錯」：有 `sized.length` 防禦。

## 建議修復順序

1. README 連結 SSRF 驗證（套 `validateUrl`＋redirect 逐跳驗證）。
2. autofix `--pr` 只 add 變更路徑；symlink 寫穿防護。
3. `isPrivateIp` 補 fe80::/10 與保留段。
4. 訂閱 KV 分頁。
5. 小字中文門檻文案、Bootstrap 4.x 判斷。
6. 其餘 P2 依序排。

## 修復狀態（2026-12-18，v1.13.1）

上表 22 項（P1 六件＋P2 十六件）已全數修復並各加回歸測試
（test/nvidia-fixes.test.mjs），測試 175/175。198.18.0.0/15 的
處理：字面 IP 網址擋下，DNS 解析結果放行（fake-IP 代理會把
公開網域映射到該段，全擋會讓 CLI 對這類使用者全站失效）。
example.com 分數不變（48/75/70），本站自檢不變（100/94/100）。
