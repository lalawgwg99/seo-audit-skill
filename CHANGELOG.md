# Changelog

## 1.20.0 — 2026-12-27

Moat items 2/4/5. (1) Work orders per AI tool: the fix list now
formats for Claude (repo + tests, tagged task/rules/jobs), ChatGPT
(no repo access — complete files/diffs, ask before inventing, one
job at a time) or Cursor (editor-applied edits, @-mention files
first). Switch on the result page (single + crawl), remembered on
device; per-job and per-tier segment copy use the same format, and
every format ends with a tick-off checklist + retest instruction.
(2) Taiwan local check, an independent heuristic subject beside AI
readiness and lead check, never folded into the SEO total: LINE
share image (og:image declared 1200x630, absolute https, file
actually fetched as an image — unverifiable probes never penalised),
Traditional Chinese lang declaration, TC font stack (HTML +
same-origin CSS), LINE / Taiwan phone contact. Pages with little
Chinese content are not judged on Taiwan targeting. LINE's actual
preview/cache is not simulated. (3) Score history trend: last 20
runs per URL in this browser's localStorage only, never uploaded,
with a trend line, a plain data table and a clear button.
Calibration unchanged: example.com SEO 48 / design 75 / security 70
(Taiwan 0 — no share image, other items not judged); our own site
100/100/100, Taiwan 89 (no LINE/phone contact, honestly).

## 1.19.1 — 2026-12-20

Favicon files, checked and shipped. The favicon check no longer
trusts the declaration alone: the fetcher probes /favicon.ico,
apple-touch-icon and the declared web manifest (content-type +
magic bytes — an SPA fallback answering 200 + index.html is not an
icon, and a WAF-blocked probe is unverifiable, never penalised).
Declared + .ico + apple-touch-icon + manifest 192/512 icons = pass;
verified gaps = warn naming each missing file (SVG-only sites were
showing a default or stale icon in Bing); nothing at all = fail.
An empty data-URI declaration (example.com's "no favicon" idiom)
does not count as an icon. Private mode still skips the check.
Calibration: example.com unchanged at SEO 48 / design 75 / security
70; our own site scored 99 under the new check before this release
and is back to 100 now that the files ship: favicon.ico (16/32/48),
apple-touch-icon 180, icon-192/512 PNG and site.webmanifest on
every page, same S/ mark as the existing SVG.

## 1.19.0 — 2026-12-20

Competitor-gap release + new home at audit.taicalc.com (old
pages.dev address 301-redirects). Five additions: (1) AI readiness
subject — can AI search find and read you, built from verified
checks only, no citation promises, no fake visibility score;
(2) homepage demo report + fix-file generator (sitemap.xml /
robots.txt / llms.txt from URLs you supply, nothing invented);
(3) lead check — analytics/pixel installed, form has somewhere to
go, tappable contact channel; heuristic, never submits forms,
cannot prove receipt; runs in private mode too; (4) plain-language
SEO/AEO/GEO guide with Google's official positions; (5) schematic
layout map with issue pins on the web (labelled not-a-screenshot)
and annotated real screenshots from the local design-deep CLI.
AI readiness and lead check are independent subjects beside the
three scores and never feed the SEO total (no double-counting):
example.com stays SEO 48 (AI 33, lead 30), self-audit stays
100/100/100 (AI 100, lead 81 — our own JS forms have no action).

## 1.18.0 — 2026-12-20

Page-intent detection + private/internal mode, and design-direction
recognition. A page that deliberately says noindex and carries
personal data (delivery routes, rosters, admin) is no longer scored
as a public site: search/share checks (canonical, sitemap, OG,
JSON-LD, growth, monetization, traffic) are skipped, and the fix
list only covers security headers, personal-data exposure
(heuristic counts, values never copied), performance and basic
usability. Auto-detection states its evidence; web toggle and CLI
--public/--private override. Design direction is inferred with a
stated confidence: dual-theme sites get a doubled palette limit,
ritual/single-tool pages are not punished for being short or
link-light; weak signals change nothing, and forcing public mode
turns adjustments off. Public-site scoring unchanged
(example.com 48/75/70, self-audit 100/100/100).

## 1.17.3 — 2026-12-19

Model-pool re-audit fixes (XSS / SSRF / security false-judgement
batches, claims verified one by one; report in
docs/model-pool-audit-2026-12-19.md). Worker audits now resolve
hostnames over DNS-over-HTTPS and refuse private answers on every
hop including redirects; reserved TLDs (.example/.test/.invalid)
blocked; capped reads cancel the download. Security checks catch
lowercase .env keys, PK\x07\x08 zip signatures, and mixed content
via srcset/CSS url()/meta refresh. Share-preview image limited to
http(s). No scoring loosened.

## 1.17.2 — 2026-12-19

Republish of 1.17.1, which was reserved by npm staged publishing and
never went live. Same package contents; version bumped so the npm
release can publish directly. No checker behaviour change.

## 1.17.1 — 2026-12-19

Published on npm as `seo-audit-skill`: `npx -y seo-audit-skill` starts
the MCP server (audit_url / crawl_site / audit_repo). package.json gains
the MCP bin entries, `mcpName` ownership marker for the MCP Registry, a
`files` allowlist, repository/homepage metadata and MCP keywords;
`server.json` added for Registry listing. No checker behaviour change.

## 1.17.0 — 2026-12-19

Retest closes the fix loop. `autofix --retest` audits the live site
first, then prints the before/after diff (score movement, fixed
count, what still needs a human, what newly appeared). After `--pr`
it says plainly to retest once merged and deployed instead of
pretending the fix is live; `--retest-url` diffs a preview deploy
against the live site now. Web report gains a "come back and
retest" fold with a copyable retest link, and the fix spec pack
ends with retest instructions. Fixture loop measured: SEO 42 -> 76,
8 fixed, 8 still manual, 1 newly surfaced (entity-signals warn
from the Organization skeleton, shown honestly). Tests 217/217.

## 1.16.3 — 2026-12-19

Palette consolidation, dogfooding our own check: the site's design
score was 94 because d-palette counted 17 colours (23 raw). Print
greys now reuse the ink/muted/line tokens, chart colours are named
--dim-* tokens, and the unknown grey merges into muted. Result:
13 colours (14 raw), palette check passes, design score 100.
No threshold change; text contrast improves everywhere it moved.

## 1.16.2 — 2026-12-18

gradeLabel guard: a missing score (null/undefined/NaN) now reads
"No score" / 「無法評分」 instead of the lowest grade. Callers
already gate on WAF-blocked reports, so nothing on screen changes;
the guard keeps the honesty rule in the function itself. Found by
the model-pool code audit, now in docs/.

## 1.16.1 — 2026-12-18

Positioning copy pass, no engine change. One line everywhere —
home page (en/zh), README, skill description: paste a URL, see
what to fix first; plain language, evidence for every item, a
fix list to copy to your AI. No sign-up, no scare tactics, no
course to sell. Small-tool descriptions trimmed so they stay
side doors, not the main line. Scores unchanged.

## 1.16.0 — 2026-12-18

Removed three features by maintainer decision — focus on the
core check, no half-open doors:

- Weekly email tracking entry removed from the site (it was
  never switched on; the form only ever answered 503). The
  subscribe backend code stays dormant in the repo, unpromoted;
  the privacy page now states no email addresses are collected.
- Email health small tool removed entirely: UI, API mode,
  CLI `--email`, MCP `email_health` tool and the engine file.
  The separate CLI `--dns-checks` SPF/DMARC signal stays.
- Webhook / public API promotion removed: site entries, the
  API docs page and README claims are gone. The audit endpoint
  and CLI webhook code stay for existing users, unpromoted.

Guard test keeps the removed entries off public surfaces.
Scores unchanged (example.com 48/75/70).

## 1.15.1 — 2026-12-18

Mobile declutter: core first, secondary folded (204 tests).
Measured at 390px before/after (screens of 844px): home
3.04 -> 2.60, small tools 5.83 -> 2.55 (after an X check
6.74 -> 2.85), repo check 3.12 -> 1.00, result page
7.27 -> 5.53, guides 6.58 -> 6.07 and 5.83 -> 5.42.

- X weight simulator folded behind a plain summary; the
  simulation disclaimer stays visible outside the fold.
  X draft results expand only missing signals; passed
  signals fold into one line.
- Category pages (repo / small tools) no longer carry the
  sample card, AI preview, guide links, FAQ and scoring
  explainer below the tool; result view drops guide/FAQ
  below the report.
- AI-fix example code, dimension scores, score charts,
  crawl template groups and sampled-page list folded.
- Guide table of contents folded on mobile, open on desktop.
- Copy/X textareas 6 -> 4 rows. No checks, scores or
  honesty labels removed; fold summaries are 48px targets.

## 1.15.0 — 2026-12-18

New small tool: X post signal check + weight simulator (199 tests).
Pure frontend, draft never leaves the browser.

- Draft check: paste a post draft, seven signal rows (invites
  replies, copy-link worthy, forwardable/quotable, media, link
  context, first-line hook, weighted length), each with the
  official weight and a plain-language note. Signal completeness,
  not an X score; no reach prediction.
- Weight simulator: estimated actions per 1,000 viewers x official
  weights, contribution bars. Labelled a simulation; the rates are
  the user's own estimates.
- Weights read from X's official xai-org/x-algorithm repo
  (home-mixer/params/param.rs, synced 2026-12-17): copy-link 20.0,
  quote 7.0, reply 5.0 (+15 mutual), DM 5.0, follow 4.0, repost 1.0,
  like 0.708, open-link 0.2, profile click 0.0; negatives to
  report -234. Copy states the official reading: weights multiply
  predicted probability, not counts, and can change server-side.
  No account/post lookup, no scraping.

## 1.14.0 — 2026-12-18

GEO-era schema checks, worded to Google's official position (no
"GEO tricks", no AI-citation-rate claims; see
docs/geo-google-official-check-2026-12-18.md). 34 scored checks
(+2 info-only), dimension weights unchanged (points rebalanced
inside dimensions), 191 tests:

- New: schema field completeness (Product offers/price/availability,
  Review author/ratingValue, AggregateRating, VideoObject
  name/thumbnailUrl/uploadDate; video embed without VideoObject
  warns). Scored only when applicable — other pages get "unknown".
- New: FAQ markup vs visible text (question missing from the page
  fails, per Google's structured-data rules; copy notes FAQ rich
  results have been restricted since 2023).
- New: entity signals (Organization/Person + sameAs, article
  author) and review markup for commerce/local pages, with the
  self-serving/fake-review red line in the copy.
- Whole-site: internal-link structure — orphans, dead ends, hub
  page — as a stated heuristic, never a topic-weight score.
- llms.txt stays info-only with official wording: Google states
  Search does not use it; other AI tools may read it (optional).
  Training-crawler copy clarifies Google-Extended does not affect
  Search ranking or AI Overviews.
- autofix: FAQPage built from visible details/summary Q&A,
  Organization skeleton on the home page, Product skeleton when
  price + buy signals exist, Review skeleton with TODO placeholders.
  Placeholders are listed for human confirmation; ratings and stock
  are never invented. Idempotent.
- This site now declares Organization + sameAs. example.com still
  scores 48/75/70; self-check unchanged.

## 1.13.1 — 2026-12-18

NVIDIA large-model code audit fixes (every confirmed item verified
and reproduced before fixing; see
docs/nvidia-code-audit-2026-12-18.md). 22 items, each with a
regression test (175 tests total):

- Repo deep check: README links now go through the same SSRF
  validation as audit URLs, redirects re-validated per hop (was a
  blind HEAD to any URL in a README).
- autofix --pr stages only the files autofix changed — never
  `git add -A`, so an untracked local .env cannot be pushed.
  Branch names are timestamped (twice a day works), symlinks are
  never followed or written through, collection is depth/size
  capped, and huge diffs no longer build an O(N x M) table.
- isPrivateIp covers fe80::/10 (fe81::1 slipped through), site-local,
  multicast, documentation and NAT64-embedded addresses, plus
  benchmarking/TEST-NET IPv4 (198.18/15 still allowed as a DNS
  result for fake-IP proxies, refused as a literal URL).
- Subscribe cap counting pages through KV list() past 1000 keys.
- Small-text Chinese thresholds now match the judgement (5/15%);
  Bootstrap 4.0-4.2 judged outdated.
- Accuracy: unquoted mixed-content attributes, one-line secret
  .env, tagless wp-config.php.bak, robots mid-pattern wildcards,
  link attributes containing >, palette counting rgb/hsl/named
  colours, touch targets for select/textarea, max-width media
  queries, percentage lengths unknown instead of guessed,
  streaming capped reads, CJK JSON-LD names, JSON-LD script
  weight wherever the type attribute sits.
- Front end: PK card download revokes its blob URL after a delay;
  the deep-check button no longer overwrites a just-typed URL.

example.com unchanged at SEO 48 / design 75 / security 70;
self-audit unchanged at 100/94/100.

## 1.13.0 — 2026-12-18

Design-review fixes (Gemini 4 Neon critique, every item verified
against the code before fixing; see
docs/gemini-design-review-2026-12-18.md):

- One score-colour rule site-wide: 0–49 red-orange, 50–79 amber,
  80–100 teal. The home sample card no longer paints 48 amber and
  75 teal while the result page paints them red and amber.
- Result page rebuilt: re-test input collapsed behind a one-line
  bar, "copy for your AI" is the first action, the fix list is one
  P0/P1/P2 tabbed accordion (the same items were printed three
  times), share-unlock sits after the 3rd P0 item instead of
  blocking the list, and long sections fold. Example.com result
  page: about 23 phone screens down to about 7.
- "Locked" wording gone: the security score reads "Share to see —
  free, no sign-up" instead of looking like a paywall.
- Job ids moved into the technical-evidence line; evidence strings
  and check titles are plain Chinese in the Chinese UI
  （搜尋摘要（meta description）, no raw "missing").
- One header everywhere (home, guides, privacy): website / repo /
  small tools / guides, language switch is plain text, desktop is a
  single row.
- Home: headline no longer orphans a character, the duplicate
  example button is gone, the sample card shows example.com's real
  top-2 P0 items with consequences, and the three-item list became
  a preview of the actual copy-for-AI text.
- Guides: table of contents with anchors, example lines marked,
  call-to-action blocks top and bottom, clearer item rhythm.

## 1.12.1 — 2026-12-18

- Header had two language switches (a link plus the toggle button);
  removed the link, the toggle stays. Footer language link unchanged.
- Plain-language fix: 「網址不存」now reads 「網址不會被儲存」.

## 1.12.0 — 2026-12-18

- Traditional Chinese page at /zh/ (same working tool, opens in
  Chinese, hreflang pair with the home page) plus two plain-language
  guides: /guide/seo-checklist and /guide/security-headers. All in
  the sitemap, linked from home and /zh/.
- Own-site fixes the checker itself flagged: og:image size declared
  (1200×630), twitter:image added, JSON-LD now WebSite +
  WebApplication + FAQPage with the FAQ visible on the page, and the
  leftover neon colours from the pre-redesign CSS removed (warm-paper
  palette throughout, pie slices included).
- Share-to-unlock text now carries your three scores and links to
  your report ("My site scored SEO 94, design 88, security 100…")
  instead of a generic invitation.
- Palette check merges similar shades before counting (RGB distance
  32; thresholds unchanged). Evidence shows merged and raw counts.
  Calibration on six live sites: docs/palette-calibration-2026-12-18.md.

## 1.11.2 — 2026-12-18

- Repo check no longer dies when GitHub's shared unauthenticated
  quota (60/hour) runs out: successful results are cached server-side
  (fresh for 1 hour, so repeat checks spend no quota), and on quota
  exhaustion or GitHub being unreachable the last result within
  24 hours is served instead, clearly marked with the time it was
  checked. With no cached result the plain-language error with next
  steps (wait, or CLI with your own GITHUB_TOKEN) is unchanged.
  Privacy page updated for the repo-result cache. Scoring unchanged.

## 1.11.1 — 2026-12-17

- Performance: the audit engine (~220KB of modules) now loads lazily
  on first intent (input focus / audit submit) instead of blocking
  first paint; the copy-check tool loads on use. Static assets and
  engine modules carry `max-age=600, stale-while-revalidate=86400`
  cache headers so repeat visits skip revalidation. Subscribe form
  fetch gained a 15s timeout. Scoring unchanged.

## 1.11.0 — 2026-12-17

- Growth checklist on the result page, in the copyable fix spec pack
  (marked manual/human work), the Markdown report and the CLI: the
  three things a checker cannot do for you — submit the sitemap in
  Google Search Console, write articles for the words people search,
  and write one comparison against the alternatives. Article and
  comparison advice is tuned by site type (tool / content / commerce /
  divination / travel / other). Plainly stated: a high score is only
  the foundation, traffic comes from content, and no visitor numbers
  are promised.

## 1.10.3 — 2026-12-17

- Privacy audit: removed the maintainer's personal name from internal
  docs (replaced with a role title), and added a privacy-guard test so
  personal identifiers cannot re-enter the public repo. Privacy page
  now discloses the CORS-proxy fallback (static mirror / API outage)
  and optional email-tracking storage with one-click unsubscribe.

## 1.10.2 — 2026-12-17

- Full-feature verification audit (docs/feature-verification-2026-12-17.md):
  every claimed feature really executed against the live site/API/CLI.
  Fixed the one real inconsistency found — bundled skill scripts had
  drifted from src/ (skill CLI scored example.com 55 vs live 48);
  resynced byte-for-byte, added autofix to the skill bundle, and a
  drift-guard test so it cannot silently recur. MCP serverInfo
  version updated. Repo-audit API cache header raised to 1 hour (platform may
  override; measured must-revalidate).

## 1.10.1 — 2026-12-17

- Search keyword pass for directories and GitHub: SKILL.md
  description, README (en/zh) opening paragraph and package
  keywords now naturally include the terms people search for
  (seo audit, website health check, website audit, security
  headers, core web vitals, meta tags, sitemap, structured data,
  auto-fix PR, website checker). No scoring or behaviour change.

## 1.10.0 — 2026-12-17

- Autofix PR (docs/autofix.md): `bin/autofix.mjs` turns mechanical
  findings into a previewable diff — missing meta description
  skeleton, canonical, OG/Twitter tags, JSON-LD skeleton, viewport,
  lang, favicon link, filename alt placeholders (flagged for human
  confirmation), robots.txt, sitemap.xml, safe `_headers` (no CSP
  auto-added). Dry run by default; `--apply` writes, `--pr` opens a
  branch + PR (never main). Copy/titles never rewritten; idempotent.
  Result page gains an Autofix section (can/can't lists, copy CLI
  command, download fix pack). Dogfooded: added missing
  twitter:title/description to our own three pages. Fixture: SEO
  42 -> 74 locally.

## 1.9.1 — 2026-12-17

- Stale sample numbers fixed after the strict calibration: README
  (en/zh), home sample card and share card now show the measured
  example.com scores (SEO 48, design 75, security 70, traffic
  readiness 10) instead of the old 55/70/20. README hero screenshot
  and og.png replaced (old dark-terminal images). Guard test keeps
  every surface on the same measured constants.

## 1.9.0 — 2026-12-17

- Strict scoring calibration (docs/calibration-2026-12-17-strict.md):
  presence-only checks no longer hand out 100s. Canonical must be
  self-referencing, robots.txt needs a Sitemap line, title/description
  pass bands narrowed, content depth 600+ words, internal links 10+,
  JSON-LD needs 2+ types, og:image needs declared dimensions,
  twitter:card missing fails, grade A starts at 95 (B at 85).
  New scored checks: link-text quality, image dimensions (CLS),
  script weight, favicon (30 scored checks total).
- Design: line-height pass 1.5, responsive needs 2 breakpoints,
  rendered small-text/contrast bars raised; new headline-size and
  palette-discipline checks.
- Security: missing CSP/HSTS now fail; CSP with unsafe-inline/eval
  script sources warns; weak HSTS warns.
- Same-batch calibration: own sites 100 → 88–98 SEO, external
  48–78. Own-site findings listed in the calibration doc, standards
  not loosened to flatter ourselves.

## 1.8.1 — 2026-12-17

- Copy cut across home and result pages (docs/copy-cut-2026-12-17.md):
  visible home text −46% (zh 663→360 chars, en 1,336→719),
  result page −19%. Kicker and pie explainer removed, duplicate pie
  legend merged into the dimension rows, "usually missed" / site-type
  checks / all checks folded, every note shortened to one line.
  Honesty labels stay in shortest form (design = code estimate,
  sampled n/N pages, passive check, not a penetration test).

## 1.8.0 — 2026-12-17

- Home redesign with Gemini 4 Neon as design collaborator
  (docs/gemini-ui-review-2026-12-17.md): warm paper background
  (#F6F5F0) with charcoal ink replaces the dark terminal look;
  status colours are used only for scores and severity.
- The first screen now shows a sample diagnosis card (real
  example.com check: SEO 55, design 70, security behind the same
  share unlock as a real result, two P1 items) so visitors see
  what they get before pasting a URL.
- Categories moved to a plain-text top nav; audit mode is a text
  switch under the input; "What you get after the check" three
  rows replace the four-step flow diagram; the weight pie and
  scoring formula fold into "How the score works"; the footer
  drops the Monetization plan link (developer docs entry instead).
- No exaggerated time claim: headline is "Paste a URL. See what
  to fix first." Guarded by tests (no monetization link, sample
  card present, categories in top nav).

## 1.7.0 — 2026-12-17

- Motion in five places, all transform/opacity based, no library:
  score numbers count up and the five pie slices grow in order;
  while checking, a scan bar flows under the progress steps and
  stops when done; fix-plan P0/P1/P2 groups expand/collapse
  smoothly with items fading in; two-site PK bars grow together
  with the winner highlighted; category panels fade in on switch.
- `prefers-reduced-motion` gets a fully static version: final
  numbers immediately, no animation, no smooth scrolling.
  Guarded by tests.
- Declutter, nothing removed: the first screen is the URL input
  (mode switch below the form, category row compact, long lede
  folded away); the impact x effort chart and the re-test diff
  are folded by default (diff entry only with history); badge,
  public API, webhook, MCP and the GitHub Actions template live
  in one "For developers" fold in Small tools; the home page
  keeps one visual (the flow diagram); the share-to-unlock panel
  now appears in the result after the score, never mid-flow.
- Strict self-audit fixes: privacy/API pages get OG/Twitter/JSON-LD
  and clean-URL links (no redirect hop); API page gets the analytics
  beacon; crawl lean pages reuse a shared stylesheet cache so design
  scores match single-page audits instead of penalising unfetched CSS.

## 1.6.3 — 2026-12-17

- New small tool: AI-flavoured copy check. Paste text, get marks for
  buzzwords, slogans, stock patterns (不僅…更… / not only…but also),
  over-long sentences, repeated sentence starts and adjective stacking,
  each with a plain fix. Runs entirely in the browser, text never sent.
  Honest boundary stated in the UI: it counts writing patterns only and
  never judges who wrote the text or gives an AI probability.

## 1.6.2 — 2026-12-17

- Plain-language copy pass across the site (zh + en): shorter sentences,
  concrete facts, jargon explained on first use (P0, meta description,
  sitemap, alt, CI, SPF/DKIM/DMARC, LCP/CLS), headings renamed from
  abstract labels to plain questions ("Ways to earn", "Can the site
  handle visitors?"). Buzzwords scanned to zero with a test guard.
  Before/after list: docs/plain-copy-2026-12-17.md. No logic or
  scoring changes.

## 1.6.1 — 2026-12-17

- Five-dimension weights are now a pie (donut) chart on the home page
  and in the result report: slices 30/25/20/15/10 with a plain-language
  legend, each dimension labelled with its share of the total and the
  points it lost, plus a plain bilingual scoring note (pass = full,
  warn = half, fail = zero; fatal caps; unmeasurable items excluded).
  Weights themselves are unchanged.

## 1.6.0 — 2026-12-17

- Proactive tracking, three ways:
  - GitHub Actions template upgraded: weekly audit (site or repo),
    opens an issue on score drop or new P0, plain-language setup.
  - Webhook: CLI `--webhook URL` (or `WEBHOOK_URL`) POSTs scores,
    changes vs `--webhook-previous report.json`, new P0s and the
    report link; Slack `text` / Discord `content` one-liner included;
    10s timeout, two retries on 5xx/network, never sends keys/tokens.
  - Email tracking (web): double opt-in confirm link, one-click
    unsubscribe that deletes, max 5 URLs per email, per-IP rate
    limit, public URLs only, privacy stated in plain language.
    Storage Cloudflare KV + Resend + a separate cron Worker
    (`workers/subscribe-cron`). Until KV/Resend are configured the
    endpoint answers an honest 503 with setup steps — note Resend's
    free tier without a verified domain can only mail the owner.
  - CLI `--ssl`: certificate expiry via TLS handshake (proxy-aware).
- Weekly mail reports score changes, new P0s and lost security
  headers. SSL expiry is CLI-only (Workers cannot read peer certs).

## 1.5.0 — 2026-12-17

- Three clear doors on the home page: Website check (single page /
  whole-site sample / two-site PK), Repo check, Small tools. Advanced
  features live inside their category; the first screen stays one
  paste-a-URL check.
- Whole-site analysis from crawl data: broken internal links,
  redirecting pages, orphan pages, duplicate titles/descriptions,
  canonical pointing elsewhere / multiple canonicals, hreflang
  reciprocity, internal-link depth — sample boundary always stated.
- Site-type checks that open automatically and never deduct:
  commerce (Product schema/price/availability), local business
  (schema/hours/map), content (author/about-contact/structure),
  AI-search readiness (llms.txt, AI crawler rules, citable structure).
- GitHub repo check (web + CLI `--repo`, skill synced): README,
  install/usage/demo, license, SECURITY.md, maintenance recency,
  CI/tests/dependabot/lockfile, topics/homepage/release/templates,
  suspected secret filenames (names only, P0, contents never read).
  Basic free; deep (full tree + README link spot-check) share-unlock.
  Unauthenticated GitHub quota (60/hour) stated plainly on limit.
- Two-site PK: side-by-side SEO/design/security, plain verdict,
  catch-up fix, share link and a program-drawn share card.
- Small tools: share preview simulator (LINE/Facebook/X cards),
  domain email health (SPF/DKIM common-selector probing with scope
  stated/DMARC/MX, example records), dated static health badge with
  embed code, public API docs page (api.html).
- MCP server (`bin/mcp-server.mjs`, zero dependency): audit_url,
  crawl_site, audit_repo, email_health for other AI tools.
- Search Console CLI (`bin/gsc.mjs`): your own OAuth grant, data
  stays local, opportunity pages (striking distance, low CTR).
- GitHub Actions template: weekly sample audit + score-drop alert
  (`examples/github-actions/scheduled-audit.yml`).

All notable changes to this project. Format follows
[Keep a Changelog](https://keepachangelog.com/); versions follow the
`package.json` version.

## [1.4.0] - 2026-12-17

### Added
- Job ids (J01, J02, …) across report, fix plan and copy-to-AI spec
  (whole pack, per-tier segment, or single job), plus an impact ×
  effort matrix chart on web results (effort labelled estimated).
- Plain-language "if not fixed" consequence on every check item
  (SEO/design/security, bilingual, honest — no invented penalties).
- History diff: CLI `--compare old.json new.json` (score movement,
  fixed / new / still-open issues, single-page and crawl reports);
  web re-test of the same URL shows the diff (summary stored only in
  the visitor's browser, labelled as such).
- Template/path-pattern groups in crawl results (`/blog/[slug]`,
  `/tools/[slug]`): fix the template once, repair every page in the
  group, with per-group issue counts. Web sampling now reserves slots
  for deeper pages of large sections so templates actually repeat.
- Client PDF via print stylesheet (zero dependencies, free, no
  watermark): three scores, summary, fix plan with job ids.
- Optional Google checks in the CLI with the user's own free key
  (`--psi-key` / `GOOGLE_API_KEY`, never written to reports):
  PageSpeed Insights lab LCP/CLS/INP (`--pagespeed`), CrUX real-user
  p75 (`--crux`, 404 = too little traffic, stated plainly), Safe
  Browsing Lookup (`--safe-browsing`, hit = P0 with cleanup/review
  next steps; free tier is non-commercial only), and SPF/DMARC
  existence via Google DNS-over-HTTPS (`--dns-checks`, no key).
  Keyless PageSpeed quota is usually exhausted (429) — the CLI says
  a free key is needed instead of inventing numbers. README carries
  the key application steps. Web checker unchanged (static estimate,
  no embedded key). Search Console/GA4 remain planned, not built.
- Error states explain what happened and the next step in plain
  language (check the URL, retry, use the CLI/skill, contact email);
  technical detail folded away, no raw codes up front.
- Competitor/moat research doc: `docs/competitor-moat-2026-12-17.md`.

## [1.3.1] - 2026-12-17

### Changed
- Web UI redesign from an external design review: plain-language,
  result-oriented headline ("Paste a URL. Find the SEO, design and
  security issues to fix first." / 「貼上網址，找出該先修的 SEO、設計與
  安全問題」) with the input and CTA in the first screen; result pages
  now lead with the three scores (SEO / design / security), a one-line
  summary, the P0 list, and one bright-green primary action (copy fix
  spec) — downloads and copy actions are secondary text links.
- Methodology, sampling-boundary and security-disclaimer text folded
  into a "Scope and limits" disclosure with short scope tags up top
  (e.g. sampled 20/175 pages · passive check). Result view collapses
  the hero to a slim re-test bar and labels which mode the result is.
- Share-to-unlock guidance also appears at the bottom of the
  single-page result; "worst pages" relabelled "lowest-scoring pages
  in the sample" with a note when every sampled page scored high.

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
