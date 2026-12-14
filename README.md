# SEO Audit Skill + Checker

**Score any website 0–100 and see exactly what is missing and what to fix
first — as an AI agent skill, a zero-dependency CLI, and a web page, all
running the same engine.**

🌐 Web checker: https://seo-audit-skill.pages.dev ·
mirror: https://lalawgwg99.github.io/seo-audit-skill/

繁體中文摘要在下方。

## Install the agent skill

```bash
npx skills add lalawgwg99/seo-audit-skill --skill seo-audit
```

Works with agents that read `SKILL.md` (Claude Code, Codex, Cursor,
Gemini CLI, Muse, …). Or copy `skills/seo-audit/` into your agent's
skills folder manually.

Then ask your agent: *"Audit the SEO of https://example.com and tell me
what to fix first."*

## Use the CLI directly

Requires Node.js ≥ 18. No dependencies, nothing to install:

```bash
git clone https://github.com/lalawgwg99/seo-audit-skill.git
cd seo-audit-skill
node bin/seo-audit.mjs https://example.com          # English report
node bin/seo-audit.mjs https://example.com --zh     # 繁體中文報告
node bin/seo-audit.mjs https://example.com --md     # Markdown
node bin/seo-audit.mjs https://example.com --json   # audit.json
node bin/seo-audit.mjs https://example.com --fix-plan  # FIX_PLAN + AI fix prompt
```

## What it checks

26 scored checks (+2 info-only) in five dimensions, every result
with the evidence found:

| Dimension | Weight | Checks |
|---|---|---|
| Crawlable & indexable | 30 | HTTPS, HTTP status, redirect chain, canonical, robots meta, robots.txt, XML sitemap |
| Page structure & content | 25 | title, meta description, H1, heading hierarchy, static content depth, internal links |
| Performance & mobile | 20 | HTML fetch time, HTML size, mixed content, viewport |
| Structured data & trust | 15 | JSON-LD validity, html lang, image alt coverage, semantic landmarks |
| AI search & social readiness | 10 | Open Graph, og:image, Twitter card, AI search crawlers not blocked, JSON-LD matches visible text |

Fatal errors cap the total (HTTP 4xx/5xx or noindex → 30, robots
blocking Googlebot → 35, no HTTPS → 50, CSR shell → 60); the
exception is a WAF/bot-wall response (401/403/429), which returns
no score at all instead of a fake low one. AI training-crawler policy
plus llms.txt are reported info-only. No meta-keywords, keyword-density
or text-ratio inflation checks.

Pass = full points, warn = half, fail = zero. Anything that cannot be
verified on the fetch path is excluded from scoring and labelled —
never silently scored. The fix list is sorted by lost points, so the
first item is the one worth doing first. Full formula:
[docs/architecture.md](docs/architecture.md).

Sample (real run, 2026-12-12): `example.com` scores **55/100** —
no meta description, no Open Graph, no JSON-LD, no sitemap, thin
content. A well-built site scores in the 90s. Evidence:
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

Free diagnosis, paid delivery: contextual affiliate slots that only
render when the audit found a matching gap (fill in your own links in
`assets/config.js` — empty slots show nothing), plus a deep-audit
request flow. Plan, disclosure rules and 30-day validation criteria:
[docs/monetization.md](docs/monetization.md).

## Tests

```bash
npm test
```

## 繁體中文摘要

一個引擎、三個入口：AI agent skill、零依賴 CLI、網頁檢測器。
輸入網址就得到 0–100 總分、五個維度分數、依扣分排序的修復清單，
每一項都附實際查到的證據。報告支援英文與繁體中文；中文標題與描述
用加權長度判斷，不拿英文標準硬套。無法驗證的項目排除計分並明示，
不灌水、不猜測。安裝：`npx skills add lalawgwg99/seo-audit-skill
--skill seo-audit`。變現規劃見
[docs/monetization.md](docs/monetization.md)。

## License

MIT
