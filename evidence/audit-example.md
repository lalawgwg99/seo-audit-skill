# SEO audit — https://example.com/

**SEO score: 55/100 (D · Needs work)** · stack: unknown/static

## Dimensions

- Crawlable & indexable: 63/100 (weight 30%)
- Page structure & content: 24/100 (weight 25%)
- Performance & mobile: 100/100 (weight 20%)
- Structured data & trust: 40/100 (weight 15%)
- AI search & social readiness: 39/100 (weight 10%)

## Fix first (by lost points)

1. ✗ **Structured data (JSON-LD)** — no JSON-LD
   Add valid JSON-LD (Organization, WebSite, Article, Product…) so search engines understand the page.
2. ✗ **Canonical URL** — missing
   Add <link rel="canonical"> pointing to the preferred URL of this page.
3. ✗ **Meta description** — missing
   Add a meta description of roughly 70–160 characters that sells the click.
4. ✗ **H1 heading** — no H1
   Add an H1 that states what the page is about (more than one is not penalised).
5. ✗ **Content depth** — ~27 words of static text (near-empty shell?)
   Thin pages rarely rank. Aim for at least ~300 words of useful, original content.
6. ✗ **robots.txt** — not found
   Publish /robots.txt and reference your sitemap inside it.
7. ✗ **XML sitemap** — not found
   Publish /sitemap.xml listing your important pages and submit it in Search Console.
8. ✗ **Heading hierarchy** — no headings
   Nest headings in order (H2 under H1, H3 under H2) without skipping levels.
9. ✗ **Internal links** — 0 internal links
   Link to related pages on your own site so crawlers and readers can go deeper.
10. ✗ **Open Graph title/description** — missing
   Add og:title and og:description so shared links show a proper preview.
11. ✗ **Semantic landmarks** — no semantic landmarks
   Use header/nav/main/footer elements so the page structure is machine-readable.
12. ✗ **Open Graph image** — missing
   Add og:image (1200×630 recommended) for share previews.
13. ! **Twitter/X card** — missing (falls back to Open Graph)
   Add <meta name="twitter:card" content="summary_large_image">.

## All checks

- ✓ HTTPS: https
- ✓ HTTP status: 200
- ✓ Redirect chain: 0 redirect(s)
- ✗ Canonical URL: missing
- ✓ Indexable (robots meta): indexable (default)
- ✗ robots.txt: not found
- ✗ XML sitemap: not found
- ✓ Title tag: 14 chars: Example Domain
- ✗ Meta description: missing
- ✗ H1 heading: no H1
- ✗ Heading hierarchy: no headings
- ✗ Content depth: ~27 words of static text (near-empty shell?)
- ✗ Internal links: 0 internal links
- ✓ Load time (rough): 704 ms (HTML fetch)
- ✓ HTML size: 1 KB HTML
- ✓ No mixed content: no http resources
- ✓ Mobile viewport: width=device-width,initial-scale=1
- ✗ Structured data (JSON-LD): no JSON-LD
- ✓ Language attribute: en
- ✓ Image alt text: no images
- ✗ Semantic landmarks: no semantic landmarks
- ✗ Open Graph title/description: missing
- ✗ Open Graph image: missing
- ! Twitter/X card: missing (falls back to Open Graph)
- ✓ AI search crawlers allowed: none blocked
- ? Structured data matches visible text: no name/headline in JSON-LD
- undefined AI training crawlers (info only): none blocked (training allowed)
- undefined llms.txt (experimental, info only): absent (no penalty)

> 1 checks could not be verified on this fetch path and were excluded from scoring.
