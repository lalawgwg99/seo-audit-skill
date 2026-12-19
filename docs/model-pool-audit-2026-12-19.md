# 模型池程式碼檢測補檢（2026-12-19）

router 修復後補檢 2026-12-18 擱置三批：前端 XSS、SSRF、安全誤判。
方法：`ask-model code`（groq / openai/gpt-oss-120b 為主，4–8 秒/批），
小批輸入（約 9–23KB；25KB 以上 groq 回 413、連打觸發 429，拆小批＋間隔可解）。
指控逐項對原始碼核實＋重現驗證，屬實才修；回歸測試
`test/model-pool-fixes.test.mjs`。只送程式碼片段，不送個資。

## 第一批：前端 XSS（assets/app.js 渲染段，分 3 小批）

指控 7 項，屬實 0 項（另做 1 件防禦性收緊）：

- 不屬實 7 項：setAttribute aria-label 未轉義（setAttribute 不解析 HTML）；
  推薦連結 href 未做協定白名單（RECOMMENDATIONS 是站內靜態設定，非被檢測站資料）；
  data-page 屬性注入（esc 已轉義引號，寫入 input.value 是純文字）；
  evText/I18N 未轉義（渲染處皆 esc(evText(...))，I18N 為站內文案）；
  esc 不完整（& < > " ' 五字元齊全）；
  img src / input value 屬性脫逸（&quot; 在屬性解析後還原，不脫逸）。
- 防禦性收緊 1 件（P2）：分享預覽 og:image 只允許 http(s) 才渲染，
  擋 javascript:/data: 等怪協定進 img src。

結論：被檢測站可控內容（title、證據、URL）進 innerHTML 前全數 esc，
本批未找到可利用 XSS。

## 第二批：SSRF（src/fetch-audit.js＋functions/api/audit.js）

指控 5 項，屬實 2 項（1 P1、1 P2，另 1 件衍生修正）：

- 屬實 P1：Worker 端無 DNS 解析檢查。CLI 有 resolveCheck（node:dns），
  Pages Function 沒傳，hostname 解析到私有位址時只剩字面檢查。
  已修：新增 dohResolveCheck（DNS-over-HTTPS 查 A/AAAA，任一答案私有即擋，
  per-isolate 快取），API 單頁/PK/分享預覽/全站抽樣全接上，redirect 每跳都查。
  誠實邊界寫在程式註解：DoH 答案與平台 fetch 解析可能不同（rebinding
  TOCTOU 仍在），DoH 故障 fail-open 不擋全站檢測，字面/主機名檢查是硬層。
- 屬實 P2：保留 TLD .example/.test/.invalid 未擋。已修，validateUrl 一併擋。
- 衍生修正：readCapped 超上限只 break 不 cancel，平台可能背景續下載大檔。
  已修 reader.cancel()。fetchText 吞掉 blocked-url 會把 SSRF 擋下誤報成
  「無法驗證」，已改為向上拋。
- 不屬實 2 項：十進位/八進位/十六進位 IP 繞過（URL parser 先正規化成
  127.0.0.1，validateUrl 實測擋下）；chunked 讀滿才截斷（readCapped
  超 cap 即停，缺的只是 cancel，見上）。
- redirect 私有 IP 指控與 P1 同根因，DoH 接上後每跳都查，併案處理。

## 第三批：安全誤判（src/security.js）

指控 6 項，屬實 3 項（1 P1、2 P2）：

- 屬實 P1：.env 小寫/混合大小寫鍵名（api_key=…）漏報，敏感檔外露判不出。
  已修：鍵名與關鍵字改不分大小寫，單行非敏感旗標仍不誤報。
- 屬實 P2：zip 簽章缺 PK\x07\x08（spanning/ZIP64）。已修。
- 屬實 P2：混合內容漏 srcset、CSS url()/@import、meta refresh 的 http://。
  已修，四種來源都查。
- 不屬實 1 項：CSP default-src unsafe-inline 漏偵測——實測判 warn，
  script-src 缺席時有 fallback 到 default-src。回歸測試鎖住。
- 取捨不修 2 項：HSTS 缺 includeSubDomains 判 warn（嚴格標準是刻意設計，
  85 好/95 優秀的收緊方向，不放寬）；目錄列表 title 單獨命中判 fail
  （文件頁標題恰為 Index of /… 的誤判情境罕見，收緊會漏真 autoindex，
  既有測試鎖定現行判定）。

## 優化建議前 5 件

1. Worker DNS 檢查已補（本輪 P1）；下一步可把 DoH 快取 TTL 與答案
   一致性做成量測，確認 fail-open 發生率，數據夠再考慮 fail-closed。
2. 模型池送審輸入控制在 12KB 內、批間間隔 15 秒以上：25KB 觸發 groq
   413、連打觸發 429，拆小批後三批全成功，router 本身已無卡死。
3. 安全檢查誤判面可再補：CSP report-only 不算保護（現行不讀該標頭，
   正確）、cookie 旗標對第三方 cookie 的判定說明，讓白話文案講清邊界。
4. 前端渲染維持 esc 全覆蓋紀律：新增 innerHTML 插值時比照本批清單
   自查（屬性值、href/src 協定、data-* 回寫），可加靜態測試掃未 esc 插值。
5. SSRF 面定期重驗：URL parser 正規化行為（十進位 IP 等）靠平台實作，
   升級 runtime 後重跑 model-pool-fixes 測試確認仍擋。

## 結果

修復併入 v1.17.3，測試 225/225（新增 8 項回歸）。example.com 與自檢
分數不受影響（判定只變嚴或補漏，無放寬）。
