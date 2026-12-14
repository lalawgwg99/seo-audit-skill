# Score calibration — 2026-12-15

First calibration pass since launch (2026-12-12). Question: are the
heuristic weights inflating scores — our own sites scored 100 at launch —
and which checks misjudge real pages?

Method: local CLI (`node bin/seo-audit.mjs <url> --json`) against 12
public sites of known, differing quality, before and after the fixes
below. Every deduction was checked against the actual page/robots.txt,
not just the score. Load-time numbers come from this VM's network path
and are noisy (see finding 4); the live API numbers are quoted where
they differ.

## Sites and scores

Dimensions: crawl / content / performance / structured / AI-social.

| Site | Class | Before | After | Dimensions (after) |
|---|---|---|---|---|
| taicalc.com | own | 96 | 96 | 100/100/80/100/100 |
| fungo365.com | own | 97 | 100 | 100/100/100/100/100 |
| example.com | minimal | 51 | 55 | 63/24/100/40/39 |
| en.wikipedia.org | large | 78 | 85 | 100/80/62/100/80 |
| www.apple.com | large | 88 | 94 | 100/88/88/100/95 |
| www.bbc.com | large | 81 | 82 | 100/72/65/80/85 |
| developer.mozilla.org | medium content | 84 | 87 | 100/100/100/53/44 |
| www.smashingmagazine.com | medium content | 83 | 89 | 100/94/88/53/100 |
| css-tricks.com | medium content | 90 | 96 | 100/100/88/90/100 |
| info.cern.ch (1992 page) | plain/old | 50 | 50 | 47/72/60/20/39 |
| motherfuckingwebsite.com | plain/old | 60 | 64 | 63/68/100/27/39 |
| neverssl.com | plain/old | 43 | 43 | 47/60/33/20/39 |

"After" scores were recomputed offline from the second run's check
results with the final point allocation, so the before/after delta is
the engine change, not network weather. Live API cross-check after the
fixes: example.com 55, taicalc.com 100, fungo365.com 100 (edge fetch
196ms/193ms vs seconds from the VM — see finding 4).

## Findings and fixes

1. **Unquoted/relative hrefs were invisible.** Smashing Magazine scored
   "0 internal links" because it uses `href=/articles/`; the 1992 CERN
   page uses `HREF="WhatIs.html"`. Both are valid HTML. The anchor
   regex now accepts unquoted values and resolves relative URLs
   against the page URL. Smashing 83→89, CERN internal links 4→pass.
2. **Fetch failure was scored as absence.** Wikipedia declares
   `Sitemap: https://en.wikipedia.org/w/rest.php/site/v1/sitemap/0`,
   but that endpoint 403s this fetcher's UA, so the engine reported
   "sitemap not found" and deducted. `fetchText` now distinguishes
   absent (404/410) from unverifiable (403/429/5xx/timeout); the
   latter becomes `unknown` and is excluded, same as WAF pages.
   Wikipedia 78→85. Related: an SPA fallback answering `/robots.txt`
   with index.html + HTTP 200 no longer counts as a robots.txt.
3. **Old `<HEADER>` counted as a landmark.** On the CERN page
   `<HEADER>` is the pre-HTML5 head element. Landmarks are now only
   counted inside `<body>`.
4. **Load time was mostly network noise.** Only 1 of 12 sites passed
   the 1500ms line; even the 577-byte example.com took 1763ms cold
   (curl baseline 1.17–1.69s: DNS+TLS dominate). The same site swung
   1962–6298ms across three CLI runs, a 7-point total-score swing.
   Fixes: pass/warn lines moved to 2500/5000ms, and load-time points
   cut 7→4 inside the performance dimension (html-size 4→5,
   mixed-content 4→5, viewport 5→6; dimension weight unchanged).
   From the Cloudflare edge the same check reads 37–196ms, so on the
   hosted checker it is close to free points for any healthy server —
   it now only catches genuinely slow origins, which is the honest
   claim for a single-sample fetch.
5. **Content-length code contradicted its own advice.** The fix text
   says "~300 words" but the pass line was 150, so 11/12 sites passed
   including a 171-word 1992 page. Pass line is now 300, warn 100.
6. **JSON-LD name matching was too literal.** TaiCalc's
   `"name": "TaiCalc 生活計算工具"` vs visible `TaiCalc｜台灣生活計算工具`
   warned. Every significant token present in visible text now counts
   as a match.
7. **Empty canonical href passed.** `<link rel="canonical" href="">`
   now warns.
8. **CLI crashed with a stack trace on fetch timeout** (info.cern.ch
   and neverssl.com, first attempt). It now exits 1 with a plain
   message and no score.

## Is 100 too easy?

Distribution after fixes: 43–100, median ≈ 86. Large mature sites land
82–94 with real, verifiable deductions (BBC: no H1, 51% image alt,
668KB HTML, AI search bots blocked; Wikipedia: no meta description,
fixed-width viewport; Apple: 5-char title, 247KB HTML). Plain/old
sites land 43–64. The score discriminates.

Our own two sites score 96–100 because they were literally built
against this checklist — that is teaching-to-the-test, disclosed here
rather than hidden. 100 means "passes every hygiene check in this
engine", not "ranks well"; the README and report already say scores
are a heuristic. No weight change was justified by this sample: the
five dimension weights stay 30/25/20/15/10. The only reallocation was
inside performance (finding 4), driven by measurement variance.

Checks that never deducted in this sample: status, redirects,
robots-meta (all 12 pass — expected; they exist to catch fatal
misconfiguration, and the hard caps back them). Twitter card is
warn-only by design (X falls back to Open Graph), so half its 1 point
is effectively free. Image-alt passes when a page has no images.
These are documented, deliberate, and small.

## Still unresolved / known limits

- Single-page audit: site-wide issues (duplicate titles, orphan pages,
  crawl budget) are out of scope by design.
- Load time is one cold fetch from wherever the checker runs; treat
  ±5 points of performance-dimension movement as noise. A median of
  repeated fetches would cost 3× origin load per audit — not adopted.
- Title-length heuristic penalises short brand titles (Apple, 5 chars,
  warn). Kept: for the small sites this tool targets, a 5-char title
  is usually a mistake; brands can ignore one warn.
- `unknown` exclusion can raise a score when checks are unverifiable
  (e.g. jsonld-visible with no JSON-LD name). The report discloses the
  unknown count; the alternative — scoring unverifiable as fail —
  was rejected at launch and this calibration confirms why (finding 2).
- Sample is 12 homepages, one day, one network vantage point.
  Re-calibrate when audit volume or user feedback gives a bigger base.
