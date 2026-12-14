---
name: seo-audit
description: Audit any public website URL for SEO problems and produce a 0–100 score with dimension scores and a prioritised fix list backed by evidence. Use when the user asks to check, review, score, or improve a site's SEO, meta tags, sitemap, structured data, or search visibility. Reports in English or Traditional Chinese.
---

# SEO Audit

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
- Not for: keyword research, rank tracking, backlink analysis, or
  full-site crawls — this audits one URL at a time (run it per key page).

## Procedure

1. Run the bundled CLI (path relative to this skill folder):

   ```bash
   node scripts/seo-audit.mjs https://example.com --md
   node scripts/seo-audit.mjs https://example.com --lang zh --md   # 繁體中文報告
   node scripts/seo-audit.mjs https://example.com --json          # machine-readable
   ```

2. Report the total score, the five dimension scores, and the top fixes
   in the order given (sorted by lost points). Quote the evidence values;
   do not invent numbers the tool did not produce.
3. If the user wants fixes applied and you have access to the site's
   source, fix in priority order, then re-run the audit and report the
   score change.
4. For several pages, run the CLI once per URL and summarise the pattern
   (e.g. "every page is missing og:image") instead of pasting every report.

What it checks (26 scored checks + 2 info-only, dimension weights in
parentheses): crawlable & indexable (30) HTTPS, HTTP status, redirect
chain, canonical, robots meta, robots.txt, XML sitemap · page
structure & content (25) title, meta description, H1, heading
hierarchy, content depth, internal links · performance & mobile (20)
HTML fetch time, HTML size, mixed content, viewport · structured
data & trust (15) JSON-LD validity, html lang, image alt coverage,
semantic landmarks · AI search & social readiness (10) Open Graph,
og:image, Twitter card, AI search crawlers not blocked, JSON-LD
matches visible text. Info-only, never scored: AI training-crawler
policy and llms.txt. Fatal errors cap the total (HTTP 4xx/5xx or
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
