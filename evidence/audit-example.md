# SEO audit — https://example.com/

**SEO score: 48/100 (F · Critical)** · stack: unknown/static

Verdict: Stop the bleeding first — Fatal cap or very low score. P0 first, spend later.
Site type: Other / unclear (low) · Design score: 75/100 (static)
Scope: this page only (+ its same-origin CSS/JS). Other pages may differ.
Site-type checks (no score deduction):
  [info] llms.txt (experimental) — Absent. No penalty — it is a convention, not a ranking factor.
  [info] AI crawler rules in robots.txt — No AI crawler is fully blocked in robots.txt.
  [info] Citable structure (clear sections + dates) — Clear H2 sections and visible dates make a page easier for AI to cite.
Traffic readiness: 10/100
Security score: 70/100 — Passive security hygiene check — it only reads public responses (headers, page HTML, and whether well-known sensitive paths exist). It is not a penetration test; finding nothing here does not mean the site has no vulnerabilities.
- HTTP redirects to HTTPS: The http:// address did not redirect to https:// — visitors typing the bare domain may land on the unencrypted version.
- Content-Security-Policy header: No Content-Security-Policy header — the browser has no allowlist limiting where scripts may load from.
- HSTS header: No Strict-Transport-Security header — a first visit over http can still be downgraded.
- Clickjacking protection (X-Frame-Options / frame-ancestors): Nothing stops other sites from embedding this page in an iframe (clickjacking).
- X-Content-Type-Options: nosniff: No X-Content-Type-Options: nosniff — browsers may guess file types and execute uploads as scripts.
- Referrer-Policy header: No Referrer-Policy — full page URLs (which may contain tokens) can leak to third-party sites.
- Permissions-Policy header: No Permissions-Policy — embedded content can request camera/microphone/geolocation without an allowlist.
Monetization gate: not yet — fix basics before ads/affiliate
- SEO score is 48 (below 60): fix the basics before adding revenue features.
- The first screen is broken (visitors cannot see the main content/action), so ads or affiliate links would land on a page people bounce from.
- The page h1 fails: search engines and visitors cannot tell what this page is.

## Fix these three first

J01 [P0] **Meta description** — missing
   Add a meta description of roughly 70–160 characters that sells the click. (est. 0.5h)
J02 [P0] **H1 heading** — no H1
   Add an H1 that states what the page is about (more than one is not penalised). (est. 0.5h)
J03 [P0] **HSTS header** — No Strict-Transport-Security header — a first visit over http can still be downgraded.
   Add Strict-Transport-Security: max-age=31536000; includeSubDomains once HTTPS is stable everywhere. (est. 0.5h)
## Dimensions

- Crawlable & indexable: 63/100 (weight 30%)
- Page structure & content: 11/100 (weight 25%)
- Performance & mobile: 100/100 (weight 20%)
- Structured data & trust: 17/100 (weight 15%)
- AI search & social readiness: 33/100 (weight 10%)

## Fix first (by lost points)

1. ✗ **Structured data (JSON-LD)** — no JSON-LD
   Add valid JSON-LD (Organization, WebSite, Article, Product…) so search engines understand the page.
2. ✗ **Canonical URL** — missing
   Add <link rel="canonical"> pointing to the preferred URL of this page.
3. ✗ **Meta description** — missing
   Add a meta description of roughly 70–160 characters that sells the click.
4. ✗ **Content depth** — ~27 words of static text (near-empty shell?)
   Thin pages rarely rank. Aim for 600+ words of useful, original content on pages you want found; under ~250 reads as a shell.
5. ✗ **robots.txt** — not found
   Publish /robots.txt and reference your sitemap inside it.
6. ✗ **XML sitemap** — not found
   Publish /sitemap.xml listing your important pages and submit it in Search Console.
7. ✗ **H1 heading** — no H1
   Add an H1 that states what the page is about (more than one is not penalised).
8. ✗ **Heading hierarchy** — no headings
   Nest headings in order (H2 under H1, H3 under H2) without skipping levels.
9. ✗ **Internal links** — 0 internal link(s)
   Link to related pages on your own site (10+ on a hub/home page) so crawlers and readers can go deeper.
10. ✗ **Open Graph title/description** — missing
   Add og:title and og:description so shared links show a proper preview.
11. ! **Title tag** — 14 chars (short): Example Domain
   Write a unique title of roughly 30–60 characters (15–30 CJK characters) with the main keyword near the front. Very short or very long titles get truncated or rewritten.
12. ✗ **Semantic landmarks** — no semantic landmarks
   Use header/nav/main/footer elements so the page structure is machine-readable.
13. ✗ **Favicon** — no rel=icon declared
   Add a favicon (rel="icon"); it shows in tabs, bookmarks and search results and signals a maintained site.
14. ✗ **Open Graph image** — missing
   Add og:image at 1200×630 and declare og:image:width/height so LINE/Facebook/X render the large preview reliably.
15. ✗ **Twitter/X card** — missing (X falls back to Open Graph, often as a small card)
   Add <meta name="twitter:card" content="summary_large_image">.

## All checks

- ✓ HTTPS: https
- ✓ HTTP status: 200
- ✓ Redirect chain: 0 redirect(s)
- ✗ Canonical URL: missing
- ✓ Indexable (robots meta): indexable (default)
- ✗ robots.txt: not found
- ✗ XML sitemap: not found
- ! Title tag: 14 chars (short): Example Domain
- ✗ Meta description: missing
- ✗ H1 heading: no H1
- ✗ Heading hierarchy: no headings
- ✗ Content depth: ~27 words of static text (near-empty shell?)
- ✗ Internal links: 0 internal link(s)
- ? Link text quality: no links
- ✓ Load time (rough): 629 ms (HTML fetch)
- ✓ HTML size: 1 KB HTML
- ✓ No mixed content: no http resources
- ✓ Mobile viewport: width=device-width,initial-scale=1
- ? Image dimensions (CLS): no images to check
- ✓ Script weight: 1 external script(s), 0 KB inline JS
- ✗ Structured data (JSON-LD): no JSON-LD
- ✓ Language attribute: en
- ? Image alt text: no images to check
- ✗ Semantic landmarks: no semantic landmarks
- ✗ Favicon: no rel=icon declared
- ✗ Open Graph title/description: missing
- ✗ Open Graph image: missing
- ✗ Twitter/X card: missing (X falls back to Open Graph, often as a small card)
- ✓ AI search crawlers allowed: none blocked
- ? Structured data matches visible text: no name/headline in JSON-LD
- undefined AI training crawlers (info only): none blocked (training allowed)
- undefined llms.txt (experimental, info only): absent (no penalty)

> 4 checks could not be verified on this fetch path and were excluded from scoring.
