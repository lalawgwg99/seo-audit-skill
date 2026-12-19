# Autofix — 自動修復 PR

不只給施工單，直接產出可合併的修復。只修機械性、低風險項目；
文案與標題不自動改。

## 用法

```bash
# 預覽 diff（預設，不寫任何檔案）
node bin/autofix.mjs . --site-url https://your-site.example

# 寫入檔案，自己 commit
node bin/autofix.mjs . --site-url https://your-site.example --apply

# 開分支＋推送＋開 PR（需要 gh 已登入；絕不推 main）
node bin/autofix.mjs . --site-url https://your-site.example --pr

# 修完複測：修前/修後對照（分數、修好幾件、剩幾件要人工）
node bin/autofix.mjs . --site-url https://your-site.example --apply --retest

# 有預覽部署：直接跟線上站對照，不用等合併
node bin/autofix.mjs . --site-url https://your-site.example --retest-url https://preview.example

# 直接對 GitHub repo（clone 到暫存目錄；--pr 需要你有推送權限）
node bin/autofix.mjs owner/repo --site-url https://your-site.example --pr
```

沒裝 repo 也能跑：`npx --yes -p github:lalawgwg99/seo-audit-skill autofix . --site-url <網址> --pr`

## 能自動修（只補缺的）

- 搜尋摘要骨架（取首段文字，沒有就留 TODO 並標記人工填）
- Canonical 標準網址（需要 `--site-url`，不知道就不猜）
- Open Graph 標題/描述/類型/網址、Twitter/X 卡片標籤
- JSON-LD WebSite 骨架
- 手機 viewport、html lang
- Favicon 連結（repo 裡有圖示檔才加）
- 圖片 alt 佔位（由檔名產生，PR 內文明列、需人工確認）
- robots.txt（建立或補 Sitemap 行）
- sitemap.xml（依現有 HTML 檔案產生）
- `_headers` 安全標頭：X-Content-Type-Options、Referrer-Policy、
  X-Frame-Options、Permissions-Policy、HTTPS 時加 HSTS。
  **不自動加 CSP**——猜錯會弄壞網站。

## 不自動做（只給建議）

標題/內容文案、H1 與標題階層、內容深度、alt 是否真的描述圖片、
分享圖製作、CSP。

## 安全規則

- 預設 dry run，先看 diff；`--apply`／`--pr` 才寫入。
- `--pr` 一律開新分支，絕不推 main/master；PR 內文逐項說明改了
  什麼、哪些要人工確認、怎麼複測。
- 冪等：修過的檔案重跑顯示「沒有可自動修的項目」。
- 不改任何可見文案、標題或內容；每一項可單獨 revert。

## 複測（修完證明修好）

`--retest` 先抓線上站當修前基準。`--apply` 後印本機檔案對照；
`--pr` 後明說合併部署後再複測——部署前複測看到的還是舊站，
工具不會假裝已修好。有預覽部署網址用 `--retest-url` 直接對照。
網頁報告有「修完回來複測」折疊與可複製複測連結（同一台裝置
顯示修前/修後對照），施工單尾端附複測指令。

## 實測（2026-12-17）

測試 fixture（缺全部標籤的小店首頁）：SEO 本機估算 **42 → 74**，
12 項修復，寫入後重跑零變更（冪等）。對本站自己跑：抓到三頁缺
twitter:title/description，已用工具修好（dogfood）。
