# AuditGo — SEO Audit Skill + Checker

**Paste a URL, see what to fix first.** A free website checker and
SEO audit tool: SEO, design and security scores, every issue with
the evidence found on your page, and a P0/P1/P2 fix list you can
copy to your AI — or turn mechanical fixes into an auto-fix PR.
No sign-up, no scare tactics, no course to sell. Same engine as an
AI agent skill, a zero-dependency CLI, and the web page. Site-type
and monetization advice is judgement from page signals, shown with
its reasoning — not presented as measured fact.

![AuditGo home page on desktop: paste a URL, see what to fix first](evidence/cut-1440-home.png)

![Example report card: example.com scored 48/100 with dimension bars](assets/share-report-example.png)

*Above: a real report card for example.com (SEO 48, design 75, security
70, traffic readiness 10) — the same numbers the live checker returns.
Scoring is strict: 85+ is good, 95+ is excellent.*

🌐 Web checker: https://audit.taicalc.com · 繁中版：https://audit.taicalc.com/zh/ ·
mirror: https://lalawgwg99.github.io/seo-audit-skill/

繁體中文完整版：[README.zh-TW.md](README.zh-TW.md)（摘要也在下方）。

## Install the agent skill

```bash
npx skills add lalawgwg99/seo-audit-skill --skill seo-audit
```

Format-compatible with agents that read `SKILL.md` (Claude Code,
Codex, Cursor, Gemini CLI, Muse, …). Honest status: the engine and
CLI are tested here on every change; each agent host above is
format-compatible but not yet verified end-to-end by us — if you run
it in one, an issue report either way is welcome. Or copy
`skills/seo-audit/` into your agent's skills folder manually.

Then ask your agent: *"Audit the SEO of https://example.com and tell me
what to fix first."*

## Use the CLI directly

The audit CLI requires Node.js ≥ 18. No dependencies, nothing to
install. The deep-render CLI (`bin/design-deep.mjs`) additionally
requires Node.js ≥ 22 and a local Chrome/Chromium:

```bash
git clone https://github.com/lalawgwg99/seo-audit-skill.git
cd seo-audit-skill
node bin/seo-audit.mjs https://example.com          # English report
node bin/seo-audit.mjs https://example.com --zh     # 繁體中文報告
node bin/seo-audit.mjs https://example.com --md     # Markdown
node bin/seo-audit.mjs https://example.com --json   # audit.json
node bin/seo-audit.mjs https://example.com --fix-plan  # P0/P1/P2 plan + AI fix prompt
node bin/design-deep.mjs https://example.com           # deep render: 390px/1440px screenshots + metrics.json
node bin/seo-audit.mjs https://example.com --rendered design-deep-out/metrics.json
node bin/seo-audit.mjs https://example.com --crawl    # crawl the whole site (default max 500 pages)
node bin/seo-audit.mjs https://example.com --crawl --max-pages 50 --md
node bin/seo-audit.mjs https://example.com --pagespeed  # measured CWV via Google PageSpeed Insights (optional --psi-key / PSI_API_KEY)
node bin/seo-audit.mjs --compare old.json new.json      # diff two saved JSON reports
```

## Autofix: open a fix PR

Mechanical items only — missing meta/OG/Twitter tags, canonical,
JSON-LD skeleton, viewport, lang, favicon link, alt placeholders
(flagged for human confirmation), robots.txt, sitemap.xml and safe
`_headers`. Copy and titles are never rewritten; CSP is never
auto-added. Dry run by default; you confirm before anything is
written or a PR is opened (never to main).

```bash
node bin/autofix.mjs . --site-url https://your-site.example        # preview diff
node bin/autofix.mjs . --site-url https://your-site.example --pr   # branch + PR
node bin/autofix.mjs . --site-url https://your-site.example --retest  # before/after proof
```

Details: [docs/autofix.md](docs/autofix.md). Fixture test: SEO
42 -> 74 locally, idempotent on re-run.

**Retest closes the loop.** `--retest` audits the live site first;
after `--apply` it prints the local before/after diff (scores, fixed
count, what still needs a human), and after `--pr` it says plainly
to retest once merged and deployed — or point `--retest-url` at a
preview deploy to diff it against the live site now. The web report
has the same loop: a "come back and retest" fold with a copyable
retest link, and the fix spec pack ends with retest instructions.

Every report also ends with a growth checklist: the three manual jobs
a checker cannot do — submit the sitemap in Google Search Console,
write articles for the words people search, and write one comparison
against the alternatives, tuned by site type. A high score is only
the foundation; traffic comes from content, and no visitor numbers
are promised.

## Three doors: website, repo, small tools

- **Website check** — single page, whole-site sample (20 pages), and
  two-site PK (side-by-side scores, verdict, catch-up fix, share card).
  Whole-site analysis adds broken links, orphans, duplicate
  titles/descriptions, canonical/hreflang issues and link depth, with
  the sample boundary stated. Site-type checks (commerce / local /
  content / AI readiness) open automatically and never deduct.
- **Repo check** — GitHub repository health (`--repo owner/repo` in
  the CLI): README, license, CI/tests, promotion signals, suspected
  secret filenames (names only). Basic free, deep share-unlock.
- **Small tools** — AI-flavoured copy check (paste text, marks
  buzzwords/slogans/long sentences with plain fixes, runs in-browser,
  never judges the author), X post signal check + weight simulator
  (official published weights, draft stays in-browser, not an X
  score), share preview simulator (LINE/Facebook/X).
  The badge, MCP and GitHub Actions template live in a "For developers"
  fold inside Small tools. The first screen is just the URL input;
  the impact chart and re-test diff start folded; the unlock panel
  appears after the score. Motion in five places (count-up scores,
  pie slices, checking scan, fix-plan collapse, PK bars), fully
  static under prefers-reduced-motion.

Also: MCP server for other AI tools (zero dependency), via npm:

```json
{ "mcpServers": { "seo-audit": { "command": "npx", "args": ["-y", "seo-audit-skill"] } } }
```

or from a clone (`node bin/mcp-server.mjs`), Search Console opportunity CLI with your own OAuth
grant (`node bin/gsc.mjs auth`, data stays local), and a scheduled
audit + score-drop alert GitHub Actions template
(`examples/github-actions/scheduled-audit.yml`).

## GitHub Action: fail CI when your site breaks

Add one step after deploy. It audits the live page and fails the
workflow when the score drops below your minimum or a fatal problem
appears (accidental `noindex`, robots blocking Googlebot, 4xx, no
HTTPS) — the mistakes that quietly make a site unfindable.

```yaml
- uses: lalawgwg99/seo-audit-skill@main
  with:
    url: https://your-site.example/
    min-score: "80"          # optional, default 80
    lang: en                 # optional: en | zh
    fail-on-fatal-cap: "true" # optional
```

Outputs: `score`, `report-path` (JSON report). The step summary shows
the score, threshold and any fatal caps in plain words.

## Embed the checker on your site

Freelancers and agencies: paste two lines and visitors can check
their own site from your page. Free, no sign-up, no cookies, no
tracking script — the widget only opens the checker with the typed
URL, and the checker does not store it.

```html
<div data-auditgo-embed data-lang="en" data-ref="your-name"></div>
<script async src="https://audit.taicalc.com/assets/embed.js"></script>
```

`data-lang` is `en` or `zh` (Traditional Chinese). `data-ref` is your
name, carried as `utm_source` so referrals can be told apart.

## Scheduled re-checks

- **GitHub Actions**: copy `examples/github-actions/scheduled-audit.yml`
  into your repo — weekly audit (site or repo), opens an issue on
  score drop or new P0.
- **SSL expiry**: CLI `--ssl` checks certificate expiry.

## Optional Google checks (your own free key)

The CLI can add measured data from Google APIs with **your own** key —
the web checker never embeds anyone's key and stays a static estimate:

```bash
node bin/seo-audit.mjs https://example.com --pagespeed      # Lighthouse lab + CrUX field
node bin/seo-audit.mjs https://example.com --crux           # real-user p75 only
node bin/seo-audit.mjs https://example.com --safe-browsing  # phishing/malware listing
node bin/seo-audit.mjs https://example.com --dns-checks     # SPF/DMARC via DNS-over-HTTPS (no key)
```

- **PageSpeed Insights API** (`--pagespeed`): Lighthouse lab LCP/CLS/INP,
  labelled as lab data. Keyless requests share a tiny quota that is
  usually exhausted (HTTP 429) — in practice you need a key.
- **CrUX API** (included with `--pagespeed`, or `--crux`): real Chrome
  users, last 28 days, p75, labelled separately from lab data. Sites
  with too little traffic return 404 and the report says so plainly —
  never scored as zero.
- **Safe Browsing Lookup API** (`--safe-browsing`): a listing lands in
  P0 with cleanup + Search Console review next steps. **Free for
  non-commercial use only**; commercial use requires Google Web Risk.
- **SPF/DMARC** (`--dns-checks`): existence check via Google
  DNS-over-HTTPS, no key needed.

Getting a free key (no billing account required for these APIs):
1. Open Google Cloud Console, create or pick a project.
2. APIs & Services > Library: enable **PageSpeed Insights API**,
   **Chrome UX Report API** and **Safe Browsing API**.
3. APIs & Services > Credentials > Create credentials > API key.
4. Restrict the key: API restrictions = only those three APIs.
5. Pass it per run (`--psi-key KEY`) or set `GOOGLE_API_KEY` in your
   environment. The key is never written into reports or logs.

Planned later (after the 30-day validation): Search Console / GA4
authorised integration. Not implemented yet — no traffic guessing.

## Full-site health layer

Beyond the SEO score, every report now includes:

- **Verdict + fix these three first** — plain language: stop the
  bleeding, fix first, or worth continued investment.
- **P0/P1/P2 action plan** — SEO and design findings merged, ranked by
  impact per estimated hour, each with evidence, fix, effort and how to
  verify. The web page copies it as a paste-ready spec pack for an AI
  editor.
- **Design signals** — font size, line height, responsive breakpoints,
  touch-target declarations, fixed-width overflow risk, contrast pairs,
  first-screen value. On the web these are a **static estimate** from
  HTML/CSS (labelled as such, never sold as a render). For real
  measurements, `bin/design-deep.mjs` drives your local headless Chrome
  at 390px and 1440px, saves screenshots, and writes `metrics.json` to
  import back into the web report. Style findings (box-in-box,
  AI-template features) are toggleable and never enter the hard score.
- **Site type + monetization gate** — tool / content / commerce /
  divination / travel / other, tracking detection
  (GA4/GTM/AdSense/Cloudflare Web Analytics/affiliate, including tags
  injected from same-origin JS files),
  and revenue paths with placement rules — but only if the site passes
  the gate. Below the bar, the report says fix the basics first and
  shows no monetization paths. Commission figures are never hard-coded.
- **Traffic readiness, not traffic guesses** — without your GA/Search
  Console permission nobody can see real traffic, so the report scores
  whether the site can receive and measure it instead.
- **Whole-site crawl** — the web checker samples 20 representative
  pages (sitemap first, robots.txt honoured, sections spread out);
  the CLI `--crawl` walks the whole site (default max 500 pages).
  Reports give the average/min score, worst pages, most common issues
  with affected-page counts, and one deduped fix plan. The web sample
  is labelled as a sample, never sold as every page. On the web
  checker the deep layer (sample + security) is free and unlocks by
  sharing the tool link (intent-based, stored in the browser).
- **Passive security hygiene score** — security headers (CSP, HSTS,
  frame protection, nosniff, Referrer/Permissions-Policy), HTTPS
  redirect, mixed content, form transport, cookie flags, version
  disclosure, known-vulnerable JS library versions, directory
  listings, and well-known sensitive paths (`/.env`, `/.git/HEAD`,
  backups…) checked by content signature so SPA fallbacks are not
  misread as leaks; evidence shows path + status only, never content.
  Exposed sensitive files land in P0 and cap the security score.
- **Job ids + impact×effort matrix** — every fix is J01, J02, …; the
  same id appears in the report, the fix plan and the copy-to-AI spec
  (whole pack, per-tier segment, or single job), and the web result
  plots jobs on an impact × effort matrix (effort labelled estimated).
  Every item also carries a plain-language "if not fixed" consequence.
- **History diff** — `seo-audit --compare old.json new.json` shows score
  movement plus fixed / new / still-open issues; the web checker shows
  the same diff on re-test (summary stored only in your browser).
- **Template groups** — crawl results group pages by URL pattern
  (`/blog/[slug]`, `/tools/[slug]`) so one template fix repairs many
  pages, with per-group issue counts.
- **Client PDF** — print stylesheet: the web report prints/saves as a
  clean Traditional-Chinese/English client PDF, free, no watermark.
- **Optional PageSpeed** — CLI `--pagespeed` adds measured LCP/CLS/INP
  from Google PageSpeed Insights, lab vs field (CrUX) labelled; the
  web checker stays a static estimate. Keyless quota is small; a free
  key via `--psi-key` or `PSI_API_KEY` raises it.
  **Boundary: this is a passive hygiene check of public responses,
  not a penetration test — finding nothing does not mean a site has
  no vulnerabilities.** No injection/XSS/login probing, ever.

## What it checks (SEO)

34 scored checks (+2 info-only) in five dimensions, every result
with the evidence found:

| Dimension | Weight | Checks |
|---|---|---|
| Crawlable & indexable | 30 | HTTPS, HTTP status, redirect chain, canonical, robots meta, robots.txt, XML sitemap |
| Page structure & content | 25 | title, meta description, H1, heading hierarchy, static content depth, internal links |
| Performance & mobile | 20 | HTML fetch time, HTML size, mixed content, viewport |
| Structured data & trust | 15 | JSON-LD validity, schema field completeness (Product/Review/Video), review markup, html lang, image alt coverage, semantic landmarks |
| AI search & social readiness | 10 | Open Graph, og:image, Twitter card, AI search crawlers not blocked, JSON-LD matches visible text, entity signals (Organization/sameAs/author), FAQ markup matches visible text |

Fatal errors cap the total (HTTP 4xx/5xx or noindex → 30, robots
blocking Googlebot → 35, no HTTPS → 50, CSR shell → 60); the
exception is a WAF/bot-wall response (401/403/429), which returns
no score at all instead of a fake low one. AI training-crawler policy
plus llms.txt are reported info-only (Google states Search does not use llms.txt; other AI tools may read it — optional). Schema checks help machines understand the page and qualify for rich results; they do not promise AI citations. Whole-site mode also reports internal-link structure (orphans, dead ends, hub) as a heuristic, never a topic-weight score. No meta-keywords, keyword-density
or text-ratio inflation checks.

Performance boundary, stated plainly: the performance dimension
looks at HTML fetch time, HTML size, mixed content and the viewport
tag. It does not measure real-user experience metrics such as LCP or
CLS — pair this checker with PageSpeed Insights for those numbers.

Pass = full points, warn = half, fail = zero. Anything that cannot be
verified on the fetch path is excluded from scoring and labelled —
never silently scored. The fix list is sorted by lost points, so the
first item is the one worth doing first. Full formula:
[docs/architecture.md](docs/architecture.md).

Sample (real run, 2026-12-17): `example.com` scores **48/100** —
no meta description, no Open Graph, no JSON-LD, no sitemap, thin
content. A well-built site scores 85+; 95+ is excellent. Evidence:
[evidence/](evidence/).

## Why another SEO checker?

- **Deterministic, not vibes.** Lighthouse's SEO category is shallow;
  LLM-only audit skills produce fluent reports you cannot reproduce.
  This engine is plain code: same page in, same score out, every claim
  tied to a fetched value.
- **One engine everywhere.** The skill, the CLI, the web page and the
  Cloudflare backend share `src/audit-core.js`, so given the same
  fetched page and measurements they produce the same score. Fetch
  paths differ, though: through the CORS-proxy fallback, load time
  and redirect count cannot be measured, so those checks are
  excluded as `unknown` and the total can differ — the report says
  how many checks were excluded, and a WAF block (401/403/429)
  returns no score on any surface.
- **Agent-native fix loop.** `--fix-plan` emits a stack-aware
  (WordPress/Next.js/Astro/Nuxt/Shopify/…) fix plan plus a copy-paste
  prompt for AI coding tools, and a GitHub Actions template fails CI
  if a deploy accidentally ships noindex or blocks Googlebot.
- **Honest about limits.** Load time is labelled a rough fetch
  measurement, JS-rendered shells are called out in the skill, and
  unverifiable checks are excluded instead of guessed.
- **CJK-aware.** Chinese/Japanese/Korean titles and descriptions are
  length-weighted instead of judged by Latin character counts, and
  reports come in English or Traditional Chinese.
- **Safe to host.** The backend blocks private/localhost/metadata
  targets, caps redirects, time and response size
  ([docs/architecture.md](docs/architecture.md)).

## Deploy your own checker

- **Cloudflare Pages** (recommended): connect this repo, no build
  command, output directory `/`. The `functions/api/audit.js` endpoint
  gives the page a real server-side fetcher.
- **GitHub Pages**: enable Pages on `main` / root. The static copy calls
  the public Pages backend above, with a public CORS proxy as last
  resort (load time then excluded, and the page says so).

## Monetization

Disclosure, plainly: the live checker currently contains no
affiliate links of ours — every recommendation slot in
`assets/config.js` is empty, and empty slots render nothing. The
monetization paths in a report are judgement from page signals, shown
with their reasoning, not measured fact. If affiliate links are ever
filled in, they render only next to a matching gap, labelled, and
scores are never adjusted for commission.

Free diagnosis, paid delivery: contextual affiliate slots (above),
plus a deep-audit request flow. Plan, disclosure rules and 30-day
validation criteria: [docs/monetization.md](docs/monetization.md).

## Catch regressions in CI

[`templates/github-actions/seo-audit.yml`](templates/github-actions/seo-audit.yml)
is a ready-to-copy GitHub Actions workflow for your own site repo:
copy it to `.github/workflows/seo-audit.yml`, and every successful
deployment (or a manual run with a URL) gets audited; CI fails if the
score drops below the threshold or a fatal cap is hit — the classic
"deploy accidentally shipped noindex / blocked Googlebot / broke the
page" accidents get caught before users do.

## Tests

```bash
npm test
```

## 繁體中文摘要

一個引擎、三個入口：AI agent skill、零依賴 CLI、網頁檢測器。
輸入網址就得到 SEO 總分、設計訊號、白話體質判定、先改哪三件、
P0/P1/P2 施工單、站型與分潤閘門建議。SEO 與設計量測附檢查證據；
站型與變現是依頁面訊號的判斷建議，附判斷依據，不寫成檢測事實。
網頁版設計
檢查是 HTML/CSS 靜態估計（明標示）；要 390px/1440px 實測，跑
`node bin/design-deep.mjs <網址>` 用本機 Chrome 量測再匯入報告。
流量不猜：沒有 GA/Search Console 授權看不到真流量，只審流量承接體質。效能維度看 HTML 抓取時間與大小，不含 LCP／CLS 實際體驗指標，請搭配 PageSpeed Insights。變現揭露：目前沒有放我們自己的推廣連結，變現路徑是判斷建議、附判斷依據。報告支援英文與繁體中文；中文標題與描述
用加權長度判斷，不拿英文標準硬套。無法驗證的項目排除計分並明示，
不灌水、不猜測。安裝：`npx skills add lalawgwg99/seo-audit-skill
--skill seo-audit`。變現規劃見
[docs/monetization.md](docs/monetization.md)。

## License

MIT
