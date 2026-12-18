# GEO 影片主張 × Google 官方說法對照（2026-12-18）

兩支 Sorla 超簡單行銷影片的主張，逐項用 Google 官方文件確認。查不到官方原文的明說，不用二手文章冒充官方。

## 一句話結論

Google 官方立場很清楚：**沒有專屬 GEO 秘訣，AI 搜尋建立在既有排名與品質系統上，基礎 SEO 就是方法**。影片講的功能多屬實，但「SEO 完蛋」與部分做法效果是誇大或過時。我們施工中的檢查方向大致對，但文案與判定有四處要調整（見最後）。

## 對照表

| 影片主張 | Google 官方說法 | 結論 | 我們工具該怎麼做 |
|---|---|---|---|
| 傳統 SEO 完蛋，要改做 GEO | 官方 AI 優化指南開頭：「In short, yes!」SEO 最佳實務仍然相關，因為生成式 AI 功能建立在核心排名與品質系統上；GEO/AEO 的許多「hacks」並不有效或不受支援 | 誇大 | 站上不寫「SEO 完蛋」；定位維持證據＋施工單 |
| 要爭取 AI 引用、寫獨家內容 | 官方：獨特、有價值、非商品化內容長期最影響 AI 搜尋能見度；不要為每個查詢變體大量產頁（違反 scaled content abuse 政策）、不要切碎內容（chunking）、不要專為 AI 改寫、不要追求不真實的提及 | 方向屬實，做法被官方劃界 | 可引用性檢查只查結構（標題層次、段落組織），不鼓勵大量產頁或切碎 |
| 結構化標記（FAQ/Product/Review）讓 AI 更容易引用 | 官方：結構化資料不是生成式 AI 搜尋的必要條件，也沒有專屬 schema；但作為整體 SEO 一部分仍值得做，幫助符合複合式結果資格。另官方明言結構化資料本身不是一般排名因素，能幫 Google 理解頁面、符合額外搜尋體驗資格 | 誇大（效果講過頭） | Schema 完整度檢查保留，但文案改「幫機器理解、符合複合式結果資格」，不宣稱提升 AI 引用 |
| FAQ 標記是 GEO 必備 | 官方 2023-08 公告：FAQ 複合式結果只顯示給知名權威的政府與健康網站，其他站不再常規顯示；不用主動移除標記，未被使用的結構化資料不會造成問題、也沒有效果。2026-05-07 起全面停止顯示一事，本次查證只找到二手報導引用官方文件變更紀錄，未直接查到官方原文 | 過時 | FAQ 一致性檢查保留（標記與可見內容一致是官方要求），但不要建議「加 FAQ 標記爭取曝光」；文案明說複合式結果已限縮/停用 |
| Product/Review 標記展示價格評價 | 官方：Product 標記可符合商家列表等體驗資格；Review 須是真實使用者評價、內容須在頁面可見；LocalBusiness/Organization 自我評價（self-serving）不顯示星等；商家自己寫的評價違反規範、可能觸發人工處置 | 屬實，但有紅線 | Review 檢查要加紅線提示：評價須真實、頁面可見、自家站評價自己不顯示；autofix 補骨架時占位評價要明列不可填假評價 |
| 標記內容可以跟頁面不一樣（影片未明說，但常見誤解） | 官方：不要加使用者看不到的資訊的結構化資料，即使資訊正確；標記須與可見內容一致；誤導性標記可能被忽略或遭人工處置（停用複合式結果） | 官方明文禁止 | FAQ/標記一致性檢查判 fail 有官方依據，文案可引用此原則 |
| llms.txt 是 AI 搜尋必備（GEO 圈常見主張） | 官方明言：不需要 llms.txt 或其他特殊標記，Google Search 本身不使用它們；Google 可能抓取索引該檔，但不給特殊待遇 | 官方否定（對 Google 而言） | **重要調整**：我們現有 llms.txt 檢查不能宣稱對 Google 有幫助；改文案為「Google 官方表示不使用，其他 AI 服務可能參考，屬可選」，判定降為提示、不扣重分 |
| 擋 AI 爬蟲會影響排名（常見疑慮） | 官方：Google-Extended 是訓練/非搜尋 grounding 的控制代幣，不影響收錄、不是排名訊號。注意它管的是訓練與 Gemini 等產品的 grounding；Search 的 AI 功能 grounding 另有 Search Console 控制 | 官方明言不影響排名 | 訓練爬蟲揭露檢查文案要寫清：擋 Google-Extended 不影響 Google 搜尋排名與 AI Overviews 出現，影響的是訓練與 Gemini 產品引用 |
| 主題權重是排名關鍵，要寫內容網絡 | 官方只有「新聞主題權威」系統（2023-05 公告，針對新聞型查詢的健康/政治/財經等專業領域，訊號含主題知名度、原創報導被引用、來源聲譽）；一般網站沒有公布的主題權重分數。Mueller 2023-11 對此術語表態「不用糾結」（二手報導引述） | 誇大（把新聞系統擴大成通用排名因素） | 孤兒頁/內鏈結構檢查保留，明示結構檢查、不給主題權重分數——現行做法正確；不建議為衝主題量產頁面 |
| 品牌信任、作者實體訊號重要 | 官方：E-E-A-T（經驗、專業、權威、可信）是品質評估概念；讀者會問「誰寫的」時應有正確作者署名；Organization 標記幫 Google 理解組織資訊、在搜尋結果中區分實體 | 方向屬實 | 實體/作者檢查保留，文案定位「幫讀者與 Google 確認你是誰」，不宣稱是排名保證 |
| I/O 2026 五項功能（多模態搜尋框、AI Mode Gemini 3.5 Flash、Search Agents、生成式 UI Mini App、Personal Intelligence 近 200 國） | blog.google 2026-05-19 官方公告五項皆有：搜尋框可收文字/圖片/檔案/影片/Chrome 分頁；Gemini 3.5 Flash 為 AI Mode 全球預設；information agents 24/7 背景運作、先給 AI Pro/Ultra 訂閱者（夏季）；生成式 UI 夏季對所有人免費；Personal Intelligence 擴及近 200 國、98 種語言、免訂閱 | 功能屬實，影片省略可用範圍 | 不需改檢查；對外文案若引用，須註明 Search Agents 先訂閱者、非全民同步 |

## 官方來源

- AI 優化指南（SEO 仍相關、GEO hacks、llms.txt、chunking、結構化資料非必要）：https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- AI 搜尋成功要點（2025-05-21，標記與可見內容一致）：https://developers.google.com/search/blog/2025/05/succeeding-in-ai-search
- 結構化資料入門（不可見內容不可標記）：https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data
- 結構化資料非一般排名因素（2020 官方問答）：https://developers.google.com/search/blog/2020/08/rich-results-search-console
- Review 規範（self-serving 不顯示）：https://developers.google.com/search/blog/2019/09/making-review-rich-results-more-helpful
- Review snippet 文件：https://developers.google.com/search/docs/appearance/structured-data/review-snippet
- Product/商家列表文件：https://developers.google.com/search/docs/appearance/structured-data/merchant-listing
- Organization 標記文件：https://developers.google.com/search/docs/appearance/structured-data/organization
- Google-Extended 官方說明：https://developers.google.com/crawling/docs/google-extended
- 生成式 AI 控制總覽：https://developers.google.com/search/docs/fundamentals/gen-ai-controls
- 新聞主題權威（2023-05-23）：https://developers.google.com/search/blog/2023/05/understanding-news-topic-authority
- E-E-A-T 與作者署名：https://developers.google.com/search/blog/2023/02/google-search-and-ai-content
- I/O 2026 Search 官方公告（2026-05-19）：https://blog.google/intl/en-ie/products/search-io-2026/

## 對施工中 GEO 檢查的調整建議

1. **llms.txt 檢查降級**：文案改「Google 官方表示不使用 llms.txt，其他 AI 服務可能參考」，判定改提示級、不當缺失扣分。這是現有檢查與官方說法最衝突的一處。
2. **Schema 文案去引用宣稱**：所有新檢查文案不寫「提升 AI 引用/被引用機率」，改「幫機器理解內容、符合複合式結果資格」。
3. **FAQ 檢查定位**：只查一致性（官方要求），不建議新增 FAQ 標記爭取曝光；文案註明 FAQ 複合式結果 2023 年起限縮、據二手報導 2026-05-07 起全面停止（官方原文未直接查到，文案用「已停用」前建議再核官方文件變更紀錄）。
4. **Review 紅線**：檢查與 autofix 骨架加提示——評價須真實且頁面可見、自家評價自己（LocalBusiness/Organization）不顯示星等、不可填假評價。
5. **Google-Extended 文案**：訓練爬蟲揭露寫清擋它不影響搜尋排名與 AI Overviews，影響訓練與 Gemini 產品 grounding。
6. 孤兒頁/內鏈、實體作者、VideoObject 檢查方向與官方一致，不需改判定；VideoObject 官方 AI 指南有提圖片影片增加出現機會，文案可據此寫、不誇大。
