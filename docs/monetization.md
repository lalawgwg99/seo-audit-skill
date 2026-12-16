# Monetization plan

Status: plan, not launched. Prices below are suggestions to validate,
not commitments. Affiliate rates change; confirm every program's current
terms after registering — nothing here is a quoted commission.

## Principle

Free gives the diagnosis; paid gives delivery and continuity.
Never lock the problem list itself behind a paywall — a complete free
report is what earns shares, affiliate clicks, and deep-audit leads.
Scores are never adjusted for commission. That rule is also printed on
the checker page next to any recommendation.

## Free (live now)

- Single-URL audit, total + dimension scores, prioritised fix list.
- Copyable report (text/Markdown via CLI).
- Contextual tool recommendations shown only when the audit found a
  matching gap, only for slots configured in `assets/config.js`, always
  with the disclosure line and `rel="sponsored nofollow"`.
- Deep-audit request by email (lead capture, manual fulfilment first).

## Paid (validate before building)

| Tier | Suggestion | What it adds |
|---|---|---|
| Deep fix pack (one site) | US$19–49 one-off | Whole-site crawl, competitor comparison, developer-ready FIX_PLAN + PDF |
| Monitoring | US$9–29 / month (phase 2) | Multiple sites, history & trend, scheduled re-audits, change alerts |
| Done-for-you fixes | US$199–499+ | We apply the fixes and re-audit until the caps clear |

Anchor: established audit tools charge roughly US$29–59/month for
white-label reports and embedded widgets. The free tier already gives
the honest full diagnosis (five-dimension score, evidence-graded
checklist, top-3 must-fixes, copyable AI fix prompt); paid tiers sell
saved time and finished work, never the diagnosis itself. Build order:
sell the one-off fix pack manually first; only automate subscriptions
after the 30-day criteria below are met. Taiwan-local pricing can be
tested in parallel (e.g. NT$149–299 for a single report) — all prices
are suggestions to test, not commitments.

## Affiliate categories and natural placement

Recommendations trigger from actual findings, never as generic banners:

| Gap found | Category | Programs with public affiliate offers* |
|---|---|---|
| Missing meta/OG/JSON-LD, thin content | SEO keyword/rank tools | SE Ranking, Mangools, Semrush (via Impact) |
| Missing canonical/sitemap/robots | WordPress SEO plugins | Rank Math (Yoast's program is a waitlist — do not link yet) |
| Slow load, no HTTPS | Hosting | Hostinger, SiteGround |
| No measurement habit | Analytics | Fathom (partners must be paying customers) |

\* Researched 2026-12-12 from program pages and directories. Specific
commission figures circulating in secondary sources (including ones an
AI consultant suggested for Semrush, SE Ranking, Mangools, WP Rocket,
Rank Math and hosts) are treated as unverified leads only — confirm
current rates in each program's own dashboard after registering, and
never advertise a rate you have not seen there. Ahrefs has
no public affiliate program despite many outdated pages claiming rates —
do not link or quote one. Commission models vary (fixed bounty per sale,
first-purchase percentage, recurring percentage) and most programs have
minimum payout thresholds and refund hold periods, so early months may
show earned-but-unpayable commission. The site owner must register
personally (identity, tax, payout details) and paste their own links
into `assets/config.js`; empty slots render nothing.

## Disclosure

Three layers, all required:

1. Human-readable, next to the recommendation (not buried in a footer):
   "Affiliate disclosure: links below may earn us a commission at no
   extra cost to you. Scores are never adjusted for commission."
   This follows the spirit of the FTC endorsement guides (clear and
   conspicuous) and Taiwan Fair Trade Commission endorsement rules
   (disclose material connections a reader would not expect).
2. Machine-readable: `rel="sponsored nofollow"` on every affiliate link.
3. Program terms: no brand-keyword bidding, no self-purchase, no
   coupon-site behaviour — read each program's terms before joining.

## 30-day validation criteria

Instrument first: `audit_start`, `audit_complete`, `affiliate_click`
(per slot), `deep_audit_click`, `purchase`.

| Metric (30 days) | Threshold | Meaning |
|---|---|---|
| Completed audits | ≥ 300 | Below this, fix traffic/completion before judging monetization |
| Completion rate | ≥ 60% | Lower means the flow or speed is broken |
| Affiliate click rate | ≥ 5% of completed audits | Lower means recommendations do not match the gaps |
| Approved commission | ≥ 1 sale | Proves the chain works; payout may lag due to thresholds/holds |
| Paid intent | ≥ 30 deep-audit clicks or ≥ 5 paid reports | Only then build subscription automation |
| 7-day return rate | ≥ 10% | Soil for a monitoring subscription |

Stop-loss: 300+ audits but <2% affiliate clicks and zero paid reports →
rewrite recommendation placement and the deep-audit offer, run 30 more
days. Still flat → keep it as a free tool with affiliate links
demoted to a low-key placement (disclosure still sits next to each
link, per the rules above — demotion changes prominence, never
disclosure) and stop investing in paid features.

## Site-type monetization gate (shipped 2026-12-16)

The checker now classifies the audited site (tool / content / commerce /
divination / other) and applies a gate before suggesting any revenue
path: WAF-blocked, SEO score <60, hard caps present, first screen
cannot state its value, or missing title/H1 ⇒ **no paths shown**, only
prerequisites ("fix the basics before ads/affiliate"). Passing sites
get 2–3 per-type paths with placement rules (e.g. tool sites: below the
result area, never between input and calculate button; commerce:
model cards with non-official + price-date + disclosure labels;
divination: own paid report first, entertainment disclaimer; travel:
booking/ticket/transport and eSIM affiliate after the decision content,
never inside the comparison itself) and
disclosure/privacy reminders when those pages are missing. Commission
rates are never hard-coded in the report and revenue is never promised;
rates change and must be confirmed in each program's dashboard.
