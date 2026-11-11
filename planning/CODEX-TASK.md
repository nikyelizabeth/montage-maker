## STATE (updated 2026-11-11 by claude)
Last commit: see git log (FIX-UIREVIEW-UX-home-today-card)
Done: CP1-CP5 (Today after Recent, one Clean-up button + bar, disabled contrast, harness shots, full npm test 3757/3754/0)
Next action: none; 3554h1b-UIREVIEW follow-up queued
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Id: FIX-UIREVIEW-UX-home-today-card
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-home-today-card
Owns: src/renderer/components/HubView.tsx, src/renderer/store/homeStorage.ts, src/renderer/store/todaySteps.ts, src/renderer/styles.css (Home Today/Storage selectors only), src/shared/homeLayout.ts, test/homeTodayCard.test.ts, test/homeLayout.test.ts, planning/app/checks/ux-home-today-card.mjs, planning/reports/FIX-UIREVIEW-UX-home-today-card.md
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, any baseline, other studios

# Goal
Fix the medium differences from planning/reports/UIREVIEW-UX-home-today-card.md (read it first). Boards: planning/designs/concept/HomeV3.png, HomeV7.png.

## Checkpoints
1. Today position: place the Today card directly under Recent projects (before Tools) in the default layout (registry order; keep hide/reorder via Customize; existing saved layouts keep their order â€” no migration of user layouts, only the default). Done when: at 1440x900 and 1366x768 the whole Today card (3 rows) is visible without scrolling in the harness shot; homeLayout test covers new default order.
2. Storage card: show a proportion bar (proxies / cache / old renders, token colours) and a one-line total; replace the three Clear buttons with ONE primary "Clean up N safely..." button that opens the existing confirm listing the three categories (reuse storage.clear; never source media); keep "Storage details..." as a secondary link. Disabled when total is 0 B. Done when: confirm still required, test covers the single-action path.
3. Disabled button contrast: Clear/Clean-up disabled state readable in Mirage, Light, HC themes (tokens only). Done when: shots in 3 themes Read.
4. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-today-card.mjs`, Read both board and app shots, write a difference table in the report.
5. Run typecheck, the touched tests, and full `npm test` before the last commit (CSS change).

A new review `3554h1b-UIREVIEW-FIX-UIREVIEW-UX-home-today-card.md` must follow (one fix round cap: remaining differences go to queue-hold).

## Manager decisions
- Item 4 of the review (duplicate Jobs/Library cards vs tiles) is left to the registry dedupe pass, not this task.


## Moved from lane B (2026-11-11T06:22:18)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

