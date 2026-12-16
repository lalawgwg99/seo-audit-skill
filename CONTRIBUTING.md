# Contributing

Thanks for helping make the checker more honest and more useful.

## Ground rules

- **Evidence over vibes.** Every scored check must tie to a fetched
  value. Judgement (site type, monetization) is labelled as judgement
  with its reasoning — never presented as measured fact.
- **Never guess what you cannot verify.** Unverifiable checks are
  excluded from scoring and labelled `unknown`, not silently scored.
- **No score inflation.** No meta-keywords, keyword-density or
  text-ratio checks.
- **Bilingual.** User-facing strings ship in English and Traditional
  Chinese together.
- **Zero dependencies.** The engine, CLI and web page stay
  dependency-free; Node.js ≥ 18 (deep-render CLI ≥ 22 + Chrome).

## Workflow

1. Fork, branch, and write a failing test first (`test/*.test.mjs`,
   run with `npm test`).
2. If you touch `src/`, copy the same file to
   `skills/seo-audit/scripts/` — the skill bundles its own copy so it
   works standalone, and tests check the two stay in sync.
3. Keep the diff scoped; explain *why* in the PR, with before/after
   audit output when scoring changes.
4. Scoring changes need a calibration note: run the checker against a
   few real sites and show the scores did not move for the wrong
   reasons (see `docs/calibration-2026-12-15.md` for the format).

## Reporting bugs

Use the bug-report issue template. For a wrong score, include the
URL, what the checker said, and what you expected — that is usually
enough to reproduce.
