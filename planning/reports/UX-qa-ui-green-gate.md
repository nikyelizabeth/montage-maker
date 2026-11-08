# UX-qa-ui-green-gate
Agent: claude
Result: partial (smoke green; pr matrix baselines follow-up queued as 3444bbbbbb-UX-qa-ui-pr-baselines)

## What
- CP1 design tokens: CommandSearch.tsx group label `fontSize: 11` -> `var(--font-xs)`; styles.css `.hub-recent-open` `12px` -> `var(--font-sm)`; `.header .studio-switch button.active` `#fff` -> `var(--accent-fg)`. `npm run qa:ui -- --static`: design-tokens row PASS (pass 4, fail 0, untested 1 = harness not run).
- CP2 axe label-content-name-mismatch: Header search button aria-label now "Search commands, Ctrl K" (contains visible "Ctrl K"); toolbar overflow Menu trigger "⋯" wrapped in aria-hidden (name "More <toolbar>" no longer mismatches visible text). Smoke matrix: 0 axe rows fail.
- CP3 baselines: looked at home and video Mirage shots (intended restyle, no breakage), ran `--update-baselines`, then reran: `harness: 144 results, 0 fail, 5 untested`, `qa:ui: PASS (pass 143, fail 0, untested 5, blocking 0)`.
- CP4 pr matrix (foreground-equivalent, `--harness-timeout=60`): `qa:ui: FAIL (pass 595, fail 130, untested 5, blocking 94)`. Every failure is a `visual:` row (Light/HC and 1920x1080/150% baselines that predate the restyle, e.g. home-mirage-1920x1080@150 46.32%); no axe/layout/taskbar/clipping/undo/pop-out row fails.

## Commits
- 950bbde0 1.6.8 UX: qa:ui smoke green (tokens, axe label-in-name, baselines refreshed after restyle)

## Checks
typecheck clean; `npm run build` ok; qa:ui static, smoke (before: 26 visual fails; after update and rerun: 0 fail), pr (above). Full `npm test` not rerun: changes are CSS values, two aria attributes and one token swap.

## Follow-ups
- planning/queue/3444bbbbbb-UX-qa-ui-pr-baselines.md: review pr shots, refresh pr baselines, rerun to 0 fail.

## Deviations
- The pr matrix ran as a background command waited on to completion (foreground tool limit is 10 min; run took longer).
