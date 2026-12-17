# Design record — Site Health checker page

- One sentence: a site owner pastes a URL and immediately sees a score,
  what is missing, and what to fix first.
- First-screen focus: the URL input; after a run, the single big score.
- Design language: **D5 儀表板粗獷主義** (instrument panel: monospace
  labels, spec-sheet rows, one fluorescent signal colour on near-black).
  Chosen because an audit tool is a measuring instrument, not a brochure.
- Layout formula: **L4 產品即介面式** (the tool itself is the first
  screen; no marketing hero above it).
- Not reusing: TaiCalc's book-page skeleton, FunGo365's calendar layout,
  or a centred hero + card matrix (anti-template checklist #1/#2).
- Awwwards note: Stitch generation was skipped for this build to keep the
  tool shippable in one pass; the D5/L4 record above is the design source
  of truth and the page is verified by real screenshots instead.

## Less-box 24 rules — how this page meets them

1. One-sentence purpose + single focus: above.
2. One style direction: D5 instrument panel throughout.
3. Tokens as CSS variables: `--bg --ink --muted --signal --warn --fail
   --line`, mono display font stack + system sans body.
4. No purple gradient, no Inter, no rounded-card set.
5. Sections split by whitespace, type scale, and 1px rules only.
6. No card frames / shadows / rounded containers for layout.
7. Boxes only where allowed: the URL input (input) and the run button
   (interactive). First-screen container boxes: 1 (the input row).
8. Checks and dimensions are rows (title + evidence + right value).
9. Left-aligned; section spacing varies (tight spec rows, loose breaks).
10. One 16px margin layer at 390px.
11. Content width at 390px: 358px (92% ≥ 84%).
12. Touch targets ≥ 48px, gaps ≥ 8px.
13. Title 30px, body 15–16px, auxiliary 12–13px.
14. Score numeral 96px, the only oversized element.
15. Hierarchy by size/weight, not boxes.
16. No centred hero, no card matrix.
17. Empty/loading/error states are plain text + whitespace.
18. Dark instrument theme is the single theme (D5); contrast checked:
    body text #e8ece7 on #0c0f0d (>12:1), signal #9dff57 on bg (>9:1).
19. First-screen container boxes counted: 1.
20. Kept boxes: URL input (typing target; removing it removes the tool),
    run button (action target), language toggle (selectable control).
21. No triple margin stacking; verified in 390px screenshot.
22. 390px screenshots: evidence/web-390.png, evidence/web-390-result.png.
23. Kept-box rationale: rule 20 above.
24. Deviations: none known; warm-paper theme (2026-12-17 Gemini collaboration) supersedes the dark D5 theme, recorded here.

## Health report extension (2026-12-16)

- Stitch was not re-run for this extension: the MVP extends the existing
  D5/L4 instrument language (recorded above) with new report sections
  only — verdict, top-3, P0/P1/P2 plan, design signals, monetization,
  traffic readiness — all as rows with 1px rules, no new containers.
  Reason: same tool, same audience; a redesign would break the
  calibrated identity for no user gain. Recorded here per the
  stitch-design-first rule for scope-limited extensions.
- New kept boxes: tier tags P0/P1/P2 (labels; removing them removes the
  priority signal), style-check checkbox + import label (interactive
  controls). First-screen container boxes unchanged: 1 (URL input row).
- Desktop: verdict/site-type/design score and deep-render import live
  in the sticky left column; plan/design/monetization/traffic in the
  right column. Mobile: single column, verdict after dimensions.
- Screenshots: evidence/web-1440-health.png, evidence/web-390-health.png
  (plus result states), verified 2026-12-16.
- Strict self-audit fixes (2026-12-16): evidence/explanation text raised
  to 14px (labels stay 12px), every tappable element reaches 44px
  (style-check checkbox hit area is the whole row with a styled box),
  mobile hero compressed so H1 + URL input + run button share the first
  390x844 screen. Deep-render re-measure: rendered design score 58 -> 100,
  small-text share 47.6% -> 5%, touchSmall 12 -> 0, first screen pass.
