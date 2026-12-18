# Palette clustering calibration — 2026-12-18

## Problem

The design check `d-palette` counted distinct hex values in CSS.
Similar shades — hover states, one-step greys, near-identical surface
tints — each counted as a separate "colour", so a disciplined grey
ramp alone could fail the check. Evidence read like a false positive:
one site showed 117 colours.

## Change

Colours within an RGB distance of 32 of a more frequent colour merge
into it (most frequent colours become cluster representatives first).
Evidence now reports both numbers: merged count and raw hex count.
Thresholds are unchanged: ≤14 pass, 15–24 warn, >24 fail.

Why 32: it merges shade steps (#111111/#222222 are 29 apart,
#F6F5F0/#ECEAE2 are 17) but keeps distinct hues and status colours
apart (brick #C84319 vs amber #B4690E are 44 apart, teal #146C6E vs
green #3E8E6E are 54). A distance of 48 was rejected: it merges the
brick/amber status pair. A distance of 20 barely changes anything
(117 → 46 on the worst site, still a fail for the wrong reason).

## Before / after (live sites, 2026-12-18)

Before = production API (v1.11.2). After = local CLI with the new
engine, same day. Design score is the static estimate.

| Site | Palette before | Palette after (merged / raw) | Status | Design before → after |
|---|---|---|---|---|
| taicalc.com | 97 | 37 / 97 | fail → fail | 86 → 86 |
| yiwen64.com | 117 | 25 / 117 | fail → fail | 88 → 88 |
| nighttable78.pages.dev | 29 | 15 / 29 | fail → warn | 78 → 83 |
| jazzhome.pages.dev | 59 | 31 / 59 | fail → fail | 75 → 75 |
| fungo365.com | 14 | 8 / 14 | pass → pass | 100 → 100 |
| seo-audit-skill.pages.dev | 38 | 17 / 23 (after neon cleanup) | fail → warn | 88 → 94 (production API after deploy) |
| example.com | 2 | 2 / 2 | pass → pass | 75 → 75 |

## Reading

The bar did not move: four of six real sites still fail or warn on
palette, and only one design score changed. What changed is the
evidence — "25 colours after merging similar shades (117 raw)" is a
number a site owner can act on; "117 distinct hex colours" was not.
