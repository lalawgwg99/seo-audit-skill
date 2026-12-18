# 模型池程式碼檢測（2026-12-18）

方法：免費高階模型池 `ask-model code`，小批、每批外層 timeout 240 秒、輸入約 600 行內。
池子驗證：`ask-model speed "只回 pong"` → pong，groq / openai/gpt-oss-120b，0.9 秒。
指控逐項對原始碼核實；已修項目（Gemini 設計五件、NVIDIA 22 件、GEO 新檢查、X 工具、折疊、移除三功能）不重複列。

## 批次紀錄

- a. 計分邏輯 src/audit-core.js（196 行輸入）：**失敗**——timeout 240 秒逾時（exit 124），無輸出。依規則不重試同一批超過一次，先記錄、續跑下一批。
- b. 前端 assets/app.js lines 590-760：**失敗**——timeout 240 秒逾時（exit 124），無輸出。
- c. src/fetch-audit.js lines 30-145：**失敗**——timeout 240 秒逾時（exit 124），無輸出。
- d. src/security.js lines 1-120（改用 speed 級）：nvidia / nemotron-3.5-lightning-30b-a3b，72 秒回「None」，無內容，視同失敗。
- 補打小批（speed 級、約 46-61 行）：a 計分段 src/audit-core.js lines 780-825 成功（groq / openai/gpt-oss-120b，7.6 秒）；b/c/d 小批皆由 nvidia nemotron-3.5-lightning 回「None」（74-102 秒），無內容。

## 池子故障根因（實測）

`code` 級三批全逾時不是輸入太大：providers.json 每家 timeout_s=120、依序 fallback，外層 240 秒只夠燒掉前兩家（gemini、openrouter）就被砍，輪不到 groq。`speed` 級小輸入偶爾由 groq 秒回，但多數被 nvidia nemotron-3.5-lightning 接走且只回「None」。今晚池子對程式碼檢測不可用，建議修 router：code 級把 groq 提前、單家逾時降到 60 秒、回「None」視同失敗自動換家。

## 指控核實（唯一成功批：groq 審計分段，共 12 項）

- 不屬實 11 項：多為片段缺上下文的誤報（變數未宣告、函式未匯入、robotsMeta/finalUrl/html 可能 undefined 等）。對原始碼核實：analyze() 內 finalUrl 有預設 ""、checks/dimensions/max/got/words 皆同函式內定義、detectStack 同檔定義，產品路徑不會拋錯。
- 屬實但影響小 1 項（P2）：`gradeLabel(null)` 回「Critical/嚴重不足」而非無分數標示（src/audit-core.js:821-825）。現行呼叫端（assets/app.js:862、bin/seo-audit.mjs:457/475）都有 blockedByWaf 守門，產品畫面不會出現；屬 API 健壯性小洞，加 null 守門即可。

P0/P1：無。確認屬實清單只有上述 P2 一項。

## 優化建議（評估後排序）

模型本輪未產出可用建議（見故障根因）；以下為核實過程衍生、與定位不衝突的建議：
1. 修模型池 router（code 級 groq 提前、單家 60 秒逾時、「None」自動換家）——不修，之後每次程式碼檢測都會卡死。
2. gradeLabel 加 null 守門＋測試——小工時，防未來呼叫端漏守門時顯示假等級，守誠實原則。
3. 其餘三批（前端 XSS、SSRF、安全誤判）等池子修好再補檢，不要用今晚的失敗結果下結論。
