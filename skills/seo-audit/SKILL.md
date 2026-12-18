---
name: seo-audit
description: Website audit and SEO checker for any public URL — a website health check that scores SEO, design and mobile layout, and passive security (security headers, HTTPS), checking meta tags, canonical, sitemap, robots.txt, structured data (JSON-LD), Open Graph, and performance signals related to Core Web Vitals. Whole-site crawl, site type, monetization gate, and an evidence-backed P0/P1/P2 fix list; mechanical fixes can be turned into an auto-fix PR. Use when the user asks to run an SEO audit, check, review, score, or improve a website, or asks what to fix first / whether a site is worth continued investment. Reports in English or Traditional Chinese.
---

# Site Health Check (SEO + design + monetization)

Requires: Node.js >= 18 (built-in fetch). No npm dependencies.
Scripts are bundled in `scripts/` next to this file; no install step.

Install this skill:

```bash
npx skills add lalawgwg99/seo-audit-skill --skill seo-audit
```

Or copy the `skills/seo-audit/` folder into your agent's skills directory.

## When to Use

- The user gives a URL and asks how good its SEO is, what is missing, or
  what to fix first.
- Before/after comparison around a site launch, migration, or redesign.
- A quick technical + on-page check without signing up for a paid tool.
- Whole-site view: `--crawl` walks the site (sitemap first, robots.txt
  honoured, default max 500 pages) and aggregates worst pages, common
  issues, template groups (fix once, repair many pages) and one deduped
  fix plan. Fix items carry job ids (J01…) and a plain-language
  "if not fixed" consequence; `--compare` diffs two JSON reports
  (fixed / new / still open) for before/after verification.
- Not for: keyword research, rank tracking, or backlink analysis.

## Procedure

1. Run the bundled CLI (path relative to this skill folder):

   ```bash
   node scripts/seo-audit.mjs https://example.com --md
   node scripts/seo-audit.mjs https://example.com --lang zh --md   # 繁體中文報告
   node scripts/seo-audit.mjs https://example.com --json          # machine-readable
   node scripts/seo-audit.mjs https://example.com --fix-plan      # P0/P1/P2 plan + AI fix prompt
   node scripts/design-deep.mjs https://example.com               # deep render 390px/1440px (local Chrome, Node>=22)
   node scripts/seo-audit.mjs https://example.com --rendered design-deep-out/metrics.json
   node scripts/seo-audit.mjs https://example.com --crawl            # whole site (default max 500 pages)
   node scripts/seo-audit.mjs https://example.com --crawl --max-pages 50 --md
   node scripts/seo-audit.mjs https://example.com --pagespeed   # measured CWV (Google PageSpeed Insights; optional --psi-key / PSI_API_KEY)
   node scripts/seo-audit.mjs --compare old.json new.json       # diff two saved JSON reports
   node scripts/seo-audit.mjs https://example.com --safe-browsing  # phishing/malware listing (own free key)
   node scripts/seo-audit.mjs https://example.com --dns-checks     # SPF/DMARC via DNS-over-HTTPS (no key)
   node scripts/seo-audit.mjs --repo owner/repo --zh   # GitHub repo health (deep by default in CLI)
   node scripts/seo-audit.mjs --email example.com --zh # SPF/DKIM/DMARC/MX
   node scripts/seo-audit.mjs --share https://example.com --zh # LINE/FB/X share preview
   node scripts/seo-audit.mjs --pk https://a.example https://b.example --zh # two-site PK
   node scripts/autofix.mjs . --site-url https://example.com        # preview mechanical-fix diff (no write)
   node scripts/autofix.mjs . --site-url https://example.com --pr   # branch + PR (never main)
   ```

2. Report the verdict, the top-3 fixes, the SEO total + dimension
   scores, the design score (labelled static estimate or rendered
   measurement), site type and monetization gate result. Quote the
   evidence values; do not invent numbers the tool did not produce.
   Never present static design signals as rendered measurements, and
   never guess traffic numbers — traffic readiness is not traffic.
   Google measured data is opt-in CLI only (`--pagespeed` lab + CrUX
   field, `--safe-browsing`, `--dns-checks` SPF/DMARC) with the user's
   own free key (`--psi-key` / `GOOGLE_API_KEY`); keyless PageSpeed
   quota is usually exhausted, so say a free key is needed instead of
   inventing numbers. Safe Browsing Lookup is non-commercial only.
3. If the user wants fixes applied and you have access to the site's
   source, fix in priority order, then re-run the audit and report the
   score change.
4. For several pages, run the CLI once per URL and summarise the pattern
   (e.g. "every page is missing og:image") instead of pasting every report.

Security layer: passive hygiene score (headers, HTTPS redirect, mixed
content, form transport, cookie flags, version disclosure,
known-vulnerable JS library versions, directory listings, sensitive
paths by content signature — evidence is path + status only, never
content; exposed sensitive files are P0 and cap the score). It only
reads public responses: never describe it as a penetration test, and
never claim a clean result means no vulnerabilities.

Health layer: design signals (font size, line height, breakpoints,
touch targets, overflow risk, contrast, first screen; style findings
toggleable and never in the hard score; table scroll-wrapper widths and
brand-button colours are unscored hints, not defects), P0/P1/P2 action
plan with effort + verification per item, site-type classification
(tool/content/commerce/divination/travel/other), tracking detection
(including GA4 injected from same-origin JS and Cloudflare Web
Analytics), traffic-readiness score, and a monetization gate (below the
bar = no revenue paths shown, fix basics first; commission figures
never hard-coded, revenue never promised). Reports state their
single-page scope. Design/traffic evidence is bilingual
(`evidence: { en, zh }`; `evidenceText` is the legacy zh string).
Deep render (`scripts/design-deep.mjs`, Node >= 22 + local Chrome)
measures real layout in headless Chrome at 390px/1440px and writes
metrics.json + screenshots to merge. If a site's WAF blocks the fetch,
the report says it cannot audit and gives no score — relay that plainly,
never as a site failure.

SEO checks (34 scored checks + 2 info-only, dimension weights in
parentheses): crawlable & indexable (30) HTTPS, HTTP status, redirect
chain, canonical, robots meta, robots.txt, XML sitemap · page
structure & content (25) title, meta description, H1, heading
hierarchy, content depth, internal links · performance & mobile (20)
HTML fetch time, HTML size, mixed content, viewport · structured
data & trust (15) JSON-LD validity, schema field completeness
(Product/Review/VideoObject, only when applicable), review markup
(commerce/local only), html lang, image alt coverage, semantic
landmarks · AI search & social readiness (10) Open Graph, og:image,
Twitter card, AI search crawlers not blocked, JSON-LD matches
visible text, entity signals (Organization/sameAs/author), FAQ
markup matches visible text. Info-only, never scored: AI
training-crawler policy and llms.txt (Google states Search does
not use llms.txt; other AI tools may read it — optional). Schema
checks help machines understand the page and qualify for rich
results; never claim they raise AI citation rates. Whole-site mode
reports internal-link structure (orphans, dead ends, hub) as a
heuristic, never a topic-weight score. Fatal errors cap the total (HTTP 4xx/5xx or
noindex → 30, robots blocking Googlebot → 35, no HTTPS → 50, CSR
shell → 60), except a WAF/bot-wall response (401/403/429), which
returns no score at all.
Pass = full points, warn = half, fail = zero. Checks that cannot be
verified on the fetch path are excluded from scoring and labelled
`unknown` — say so when reporting.

## Pitfalls

- The score is a diagnostic of on-page/technical basics, not a ranking
  prediction. Never promise ranking improvements from a score change.
- Load time is a rough HTML-fetch measurement from wherever the CLI runs,
  not a lab metric like Lighthouse LCP. Label it as such.
- JavaScript-rendered content is audited as served HTML. If a site renders
  client-side, thin-content or missing-heading findings may reflect the
  shell, not the rendered page — check before telling the user to rewrite.
- CJK titles/descriptions are length-weighted (a Chinese character counts
  ~2 Latin characters); do not apply Latin length rules on top.
- Only audit public URLs the user asked about. The fetcher blocks
  private/localhost/metadata targets on purpose — do not work around it.
- A `warn` is not a failure: e.g. a missing Twitter card falls back to
  Open Graph. Present severity honestly.

## Verification

- `node scripts/seo-audit.mjs https://example.com` returns a low score
  (missing meta/OG/JSON-LD/sitemap) — if it returns a high score, the
  fetch path is broken, not the site.
- After applying fixes, re-running shows the fixed checks as pass and a
  higher total; report both numbers.
- Cross-check one finding by hand (view-source for the title/canonical)
  before presenting a surprising result.
