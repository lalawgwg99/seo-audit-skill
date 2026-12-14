# How this differs from existing tools

Researched 2026-12-12 from public READMEs and help pages. Numbers below
are as documented then; check each project for current versions.

| Tool | What it is | Scoring | Gap this project fills |
|---|---|---|---|
| Google Lighthouse (Apache-2.0) | Single-page lab audits; SEO category is ~10 basic hygiene checks | Transparent per-category 0–100 | Lighthouse SEO 100 only proves basics; no AI-crawler, JSON-LD-consistency or fix-plan layer |
| Unlighthouse (MIT) | Multi-page Lighthouse with sampling + CI budgets | Inherits Lighthouse | Sampling can miss pages; SEO depth still capped by Lighthouse |
| AgriciDaniel/claude-seo (MIT) | Large Claude Code skill/agent collection, incl. GEO/E-E-A-T judgement | Weights not fully published in README | LLM judgement is hard to reproduce; heavy install (Python, Chromium, Claude plan) |
| SEOnaut (MIT) | Self-hosted Go+MySQL technical crawler | Severity tiers, no single score | Heavier to deploy; checklist not fully published |
| Ahrefs Site Audit (commercial) | 170+ predefined issues | Health Score = % of crawled URLs with no Error (warnings don't count) | High scores are easy to inflate; closed and paid |

## Our position

- **Deterministic engine, evidence per finding.** Same page in, same
  score out; every check reports the observed value.
- **One engine everywhere.** Skill, CLI, web page and backend share
  `src/audit-core.js`, so the same fetched page and measurements give
  the same score on every surface. The honest exception is the fetch
  path: through the web page's CORS-proxy fallback, load time and
  redirect count cannot be measured, those checks are excluded as
  `unknown`, and the total can differ from a direct CLI run — the
  report discloses the excluded count, and a WAF block (401/403/429)
  yields no score anywhere instead of a misleading low one.
- **Transparent scoring.** Weights, point table, hard caps and
  unknown-check exclusion are published in `docs/architecture.md`;
  warnings count (half points), unlike error-only health scores.
- **AI-search readiness without GEO mysticism.** We check whether
  AI search crawlers are blocked and whether structured data matches
  visible text — observable facts, labelled by evidence level.
  We do not score "likelihood of being cited" or E-E-A-T.
- **English product, Traditional Chinese reports**, with CJK-aware
  length checks instead of Latin-only rules.
- **Zero dependencies.** Node >= 18 only; no Chrome, no database,
  no account.
