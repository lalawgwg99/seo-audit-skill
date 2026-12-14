# Architecture & scoring

One engine, three surfaces:

```
src/audit-core.js    pure analysis: analyze(html, ctx) -> report (browser + Node)
src/fetch-audit.js   safe fetching: SSRF guards, redirects, size/time caps
bin/seo-audit.mjs    CLI (adds DNS-resolution SSRF check)
functions/api/audit.js  Cloudflare Pages Function: GET /api/audit?url=
index.html + assets/    checker web page (imports the same audit-core)
skills/seo-audit/       agent skill (bundled copy of the engine in scripts/)
```

## Fetch paths for the web page

1. Same-origin `/api/audit` — when deployed on Cloudflare Pages, the
   Function fetches server-side: real status, redirect count, load time.
2. The project's public Pages backend — so the GitHub Pages static copy
   can still run real audits cross-origin (the Function sends CORS
   headers).
3. Public CORS proxy fallback (`api.allorigins.win`) — last resort.
   Load time and redirect count cannot be measured honestly through a
   proxy, so those checks become `unknown` and are excluded from
   scoring; the page says so. Public proxies are also flaky, which is
   why they are last, not first.

## SSRF protection

- http/https only; URLs with credentials rejected.
- Private/reserved IP literals blocked (10/8, 172.16/12, 192.168/16,
  127/8, 169.254/16 incl. cloud metadata, CGNAT, multicast, IPv6
  loopback/link-local/ULA, IPv4-mapped forms).
- `localhost`, `*.local`, `*.internal` hostnames blocked.
- Every redirect hop is re-validated; max 5 redirects.
- 12s timeout, 2 MB response cap.
- CLI additionally resolves DNS and blocks hostnames resolving to
  private addresses. In the Worker, DNS resolution happens inside the
  platform fetch, so literal/hostname checks are the available layer;
  a hostname that publicly resolves to a private address is the known
  residual risk of the hosted endpoint.

## Scoring formula

26 scored checks (+2 info-only: AI training crawlers and llms.txt)
in 5 dimensions. Weights: crawlable &
indexable 30, page structure & content 25, performance & mobile 20,
structured data & trust 15, AI search & social readiness 10 (sum 100).
Weights are a calibrated heuristic, not a ranking formula. First
calibration pass: 2026-12-15, 12 sites, weights unchanged, six
misjudgements fixed — see [calibration-2026-12-15.md](calibration-2026-12-15.md).
Re-calibrate as more audits accumulate. Each check owns points inside its dimension and carries
`scope` (page/site), `severity` (critical/major/minor/info) and
`evidenceLevel` (verified = directly observable, heuristic = threshold
judgement, experimental = info only, never scored). The rule table
lives in `src/audit-core.js` (`CHECK_DEFS`) and is shared by the web
page, CLI and SKILL.md; a unit test asserts each dimension's points
sum to its weight.

Deliberately not checked (anti-inflation): meta keywords, keyword
density, text-to-HTML ratio, forced single H1, hard word-count gates.

### Hard caps (fatal errors ceiling the total)

| Condition | Cap |
|---|---|
| HTTP 4xx/5xx or `noindex` (except 401/403/429, see below) | 30 |
| robots.txt blocks Googlebot on the audited path | 35 |
| No HTTPS | 50 |
| Near-empty static HTML with scripts (CSR shell) | 60 |

Caps are listed in the report (`caps[]`), never applied silently.
A 401/403/429 response (WAF/bot wall) yields **no score at all**
(`blockedByWaf: true`) — it says nothing about the site's SEO; the UI
tells the user to run the local CLI instead.

### AI crawler checks

Search-index crawlers (OAI-SearchBot, Claude-SearchBot, PerplexityBot,
Applebot) are scored: being blocked costs AI-search visibility.
Training/dataset controls (GPTBot, ClaudeBot, Google-Extended,
Applebot-Extended, CCBot) are reported info-only — blocking them is a
policy choice. Names and roles were checked against operator
documentation summaries on 2026-12-12. robots.txt parsing follows
RFC 9309 group semantics: a group naming an agent replaces the `*`
group, which is exactly how sites accidentally block AI search bots.
`llms.txt` is experimental/info-only: absent costs nothing.

### Agent-native outputs

`--json` (audit.json), `--md`, and `--fix-plan` (FIX_PLAN.md with
stack-aware notes and a copy-paste prompt for AI coding tools).
Stack detection covers WordPress, Shopify, Next.js, Nuxt, Astro,
SvelteKit, Hugo, Jekyll. A GitHub Actions template in
`templates/github-actions/` fails CI on score drops or fatal caps —
the classic accidental-noindex deploy guard.

- pass = full points, warn = half, fail = 0.
- unknown (not verifiable on this fetch path) = excluded from the
  denominator, counted and disclosed in the report.
- Dimension score = earned / available points × 100, rounded.
- Total = weighted mean of dimension scores (weights renormalised if a
  whole dimension is unknown), rounded. Grades: A ≥90, B ≥80, C ≥70,
  D ≥55, F <55.
- Priority list = fail/warn checks sorted by lost points.

Length checks (title, meta description) weight CJK characters double,
so Chinese/Japanese/Korean pages are not judged by Latin counts.
Content depth counts CJK characters at half a word each.
