# Changelog

All notable changes to this project. Format follows
[Keep a Changelog](https://keepachangelog.com/); versions follow the
`package.json` version.

## [1.3.0] - 2026-12-17

### Added
- Whole-site crawl: web checker samples 20 representative pages
  (`?crawl=20`, sitemap first, robots.txt honoured, sections spread);
  CLI `--crawl [--max-pages N]` (default 500) walks the whole site.
  Aggregated average/min score, worst pages, most-common issues with
  affected-page counts, and one deduped P0/P1/P2 fix plan. The web
  sample is labelled as a sample, not every page.
- Passive security hygiene score alongside SEO/design/traffic:
  security headers, HTTPS redirect, mixed content, form transport,
  cookie flags, version disclosure, known-vulnerable JS library
  versions, directory listings, and sensitive paths (`/.env`,
  `/.git/HEAD`, backups…) matched by content signature so SPA
  fallbacks are not misread as leaks. Evidence is path + status only.
  Exposed sensitive files are P0 and cap the security score. Explicit
  boundary everywhere: passive hygiene check, not a penetration test.
- HSTS header on the checker site itself.
- Deep check (whole-site sample + security layer) is free and unlocks
  by sharing the tool link — honest intent-based unlock stored in the
  visitor's browser, no sign-up and no price anywhere in the UI.
  Basic single-page check needs no unlock.

## [1.2.0] - 2026-12-16

### Added
- Example-report button, three-step progress display, result share
  link (`?url=`), Markdown/JSON report download, and a before/after
  score comparison kept in the visitor's own browser (localStorage).
- Scoring weight chart and an explicit performance-dimension boundary
  (fetch time/size only; no LCP/CLS — pair with PageSpeed Insights).
- Coded API errors with plain-language bilingual messages per failure
  kind (invalid URL, blocked address, timeout, not-a-web-page,
  rate-limited, unreachable).
- `README.zh-TW.md` (full Traditional Chinese README), this changelog,
  `CONTRIBUTING.md`, and an issue template.

### Fixed
- Skill bundle CLI imports pointed at `../src/` (only present in the
  repo), so a clean `npx skills add` install crashed on first run.
  Scripts now import their bundled siblings; a regression test copies
  the skill folder standalone and runs it.

### Security
- SSRF guards hardened: hex IPv4-mapped IPv6 (`::ffff:7f00:1`),
  benchmarking/TEST-NET ranges, and per-hop re-validation of
  redirects for robots/sitemap/CSS/JS fetches (previously followed
  blindly). Coded verdicts from the API are never retried through the
  CORS-proxy fallback.

## [1.1.0] - 2026-12-16

### Added
- Full-site health layer: verdict, P0/P1/P2 action plan with effort
  and verification, design signals (static estimate, labelled),
  deep-render CLI for real 390px/1440px measurements, site-type
  classification (incl. travel), monetization gate, traffic-readiness
  score (never guessed traffic numbers).
- Report charts (dimension/design/traffic bars, plan distribution,
  gate state), home-page flow diagram, share report card image.
- Privacy page, security headers, `llms.txt`, bilingual evidence,
  Cloudflare Web Analytics with an audit-complete marker.
- Tracking detection from same-origin JS bundles (JS-injected GA4).

### Fixed
- False positives: table scroll-wrapper widths and brand-button
  colours are unscored hints; single-page scope stated in the report;
  the checker now classifies itself as a tool site.

## [1.0.0] - 2026-12-12

### Added
- First public release: 26 scored SEO checks (+2 info-only) in five
  dimensions, fatal-error hard caps, WAF-block returns no score,
  English + Traditional Chinese reports, zero-dependency CLI, agent
  skill (`SKILL.md`), web checker on Cloudflare Pages with a GitHub
  Pages mirror, GitHub Actions template.
