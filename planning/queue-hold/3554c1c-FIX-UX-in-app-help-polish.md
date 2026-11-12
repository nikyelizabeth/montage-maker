# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-UX-in-app-help-polish
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-in-app-help1a
Owns: src/renderer/src/help/, src/renderer/src/styles.css (help rules + side-panel top offset only), docs/help/settings/in-app-help.md, planning/app/checks/ux-in-app-help-fix.mjs, planning/reports/FIX-UX-in-app-help-polish.md
Must-not-touch: native/, src/main/, src/shared/commands.ts, any baseline

## Goal
These are the items left after the last review round (planning/reports/UIREVIEW-UX-in-app-help1a.md), held by the review-loop cap. Targets: planning/designs/concept/NotifyHelpV1.png and NotifyHelpV2.png.

## Checkpoints
1. Side panel placement (medium): the Help panel (and the Notifications panel if it shares the side-panel rule) starts **below** the studio bar or top bar, as on the board. It must not cover Export, AI, the view switcher, the bell, Help, Lock or the account button. Done when: harness shots at 1366x768 and 1440x900 (Home and Music Arrange) with Help open show those controls visible and clickable, and the check asserts that the panel top is ≥ the bottom of the studio bar.
2. Show-me callout title: bold, sentence case and the body-title size, as on the board (not large uppercase). Dim the page under the spotlight more strongly, using a token-based overlay. Done when: the re-shot show-me image is Read side by side with NotifyHelpV2.png.
3. Keycap order on Music Arrange matches the board: Space/R, L/Ctrl K, S/M. Done when: the shot matches.
4. All-themes evidence: shoot Help open (For this screen) plus the Show-me step in Mirage, Studio, Hardware, Light, Gray, Pink and High contrast at 1366x768. Done when: every theme is Read and has readable text, visible keycap borders, a visible focus ring and a visible spotlight ring.
5. Report with a difference table (element | board | app | fixed/MISSING-with-reason). Run typecheck + test/help.test.ts. Run the full npm test because styles.css changes.

## Manager decisions (already made by the reviewer)
- Keep the Show me / Open the demo project buttons (never remove features).
- Keep the title row + tab row layout and the flush dock (Flexible tier, accepted).
- The notifications column stays in 3554d.
- No further UIREVIEW round (cap reached). The manager signs off from the report.
