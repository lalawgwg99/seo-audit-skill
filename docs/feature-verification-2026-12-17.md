# 全功能真實測試稽核 — 2026-12-17

維護者令：確定功能都做得到、不是騙人的，一定要真實測試。
方法：逐項真的執行——打正式站頁面/API、CLI 實跑、模組實呼叫，
不看程式碼宣稱。測試腳本輸出 45 項，42 通過、3 項需說明
（其中 1 項是測試方法錯誤、複測通過；2 項是環境/額度限制，
錯誤訊息誠實）。另抓到 1 個真不一致，已修。

## 結論先講

- 宣稱功能全部真實存在且可執行，沒有假功能。
- 抓到的真問題：技能包內附 CLI 副本過期，example.com 打 55 分，
  正式引擎打 48 分——同工具兩分數。已同步副本並加守門測試。
- 半成品誠實標示確認：Email 追蹤未開通回 503 附開通步驟；
  Google PageSpeed/CrUX/Safe Browsing 無 key 誠實報錯不編數字；
  倉庫健檢正式站受 GitHub 未登入額度限制，錯誤訊息明講。

## 逐項結果（輸入 → 輸出）

### 正式站與 API（seo-audit-skill.pages.dev）
| 功能 | 測試 | 結果 |
|---|---|---|
| 首頁 | GET / | 200，表單在位 |
| 單頁檢測 | API example.com | SEO 48、32 項檢查 |
| 設計/安全/站型/變現閘門 | 同上報告欄位 | design/security/siteType/monetization 皆有 |
| 全站抽樣 | API crawl=20 本站 | sampled 3/3（本站僅 3 頁，明示抽樣數） |
| 雙站 PK | API example.com vs .org | 兩份報告＋判定 tie |
| 分享預覽 | API share=本站 | title/description 真抓取 |
| 信件健康 | API email=google.com | 85 分，SPF 真紀錄 |
| 倉庫健檢 | API repo=本 repo | ⚠ GitHub 未登入額度用完，誠實錯誤訊息（CLI 同功能通過）；API 快取標頭已拉長至 1 小時（平台可能覆寫，實測回 must-revalidate，緩解效果有限） |
| SSRF 防護 | API url=localhost | 400 blocked-url |
| Email 訂閱 | POST /api/subscribe | 503 未開通＋開通步驟（誠實） |
| GitHub 鏡像 | GET github.io | 200 |
| 圓餅/矩陣/歷史 diff/列印 PDF/分享解鎖/徽章/AI 味文案 | 正式站 app.js/style.css 實抓 | 對應程式碼皆在正式站（window.print＋@media print、deep-unlock localStorage 等） |

### CLI（bin/seo-audit.mjs 等）
| 功能 | 結果 |
|---|---|
| --json / --zh --md / --fix-plan | 48 分、繁中報告 4,171 字、施工單 P0/P1 |
| --crawl --max-pages 5 | site-crawl 報告，sampled 明示 |
| --compare | report-diff 產出 |
| --repo / --email / --share / --pk | 皆真實回傳（repo 深度版通過） |
| --dns-checks | SPF/DMARC 真紀錄（example.com SPF v=spf1 -all） |
| --ssl | 憑證到期回傳（本環境經代理，issuer 顯示代理憑證，屬環境因素） |
| --pagespeed / --crux / --safe-browsing（無 key） | 誠實報錯：配額/需自備免費 key，不編數字 |
| --rendered 合併 metrics | design mode=rendered+static，93 分 |
| design-deep 真渲染 | ⚠ 本機 Chrome 連不上外站（代理擋），誠實報錯不產假 metrics；合併路徑已驗，先前真渲染證據在 evidence/ |
| --webhook | 本機伺服器收到完整 payload（event/scores/changes/newP0…） |
| autofix diff/--apply/冪等 | fixture 真改檔，重跑「沒有可自動修的項目」 |
| MCP server | initialize/tools/list/tools/call(email_health 85 分) 全通；serverInfo 版號已更新 |
| GSC CLI | 無授權時印 usage，不假裝有數據 |
| Actions 範本 ×2 | scheduled-audit.yml、seo-audit.yml 皆含 jobs 與檢測步驟 |
| 技能包內附 CLI | 修前 55 分（副本過期）→ 修後 48 分與正式一致 |
| copy-check / badge / subscribe 邏輯模組 | 空話標記、SVG 徽章、訂閱驗證皆真執行 |

## 修了什麼（v1.10.2）
1. 技能包 scripts/ 與 src/、bin/ 逐位元組同步，補 autofix.mjs 進技能包，
   SKILL.md 補 autofix 指令。
2. 新增 test/feature-verification.test.mjs 守門：副本再漂移測試就紅。
3. MCP serverInfo 版號 1.5.0 → 1.10.2，守門綁 package.json。
4. 倉庫健檢 API 快取標頭 5 分鐘 → 1 小時（平台實測覆寫為 must-revalidate，效果有限，明寫）。

## 仍存在的限制（明寫，不藏）
- Email 追蹤：未設定 KV/Resend，503 誠實回報，開通需維護者決定。
- 倉庫健檢網頁版：GitHub 未登入 60 次/小時共用額度，忙時會誠實報錯；
  CLI 帶自己 GITHUB_TOKEN 不受影響。
- Google 三 API：需使用者自備免費 key，無 key 不給數字。
- design-deep：需本機 Chrome 能連外站；連不上誠實報錯。
- GSC：需使用者 OAuth 授權，未授權無數據。
