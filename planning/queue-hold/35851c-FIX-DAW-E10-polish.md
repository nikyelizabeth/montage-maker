# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-DAW-E10-polish
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E10-fix
Owns: src/renderer/src/styles.css (take-lane / take-regions rules only), src/renderer/src/components/ArrangementLanes.tsx (TakeLanesPanel only), src/renderer/src/music/MusicWorkspace.tsx (takes notice condition only), docs/help/music/take-lanes.md, planning/app/checks/uireview-daw-e10.mjs, planning/reports/FIX-DAW-E10-polish.md
Must-not-touch: native/, src/main/, project format, comp/take data model, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Polish after the last allowed review round of DAW-E10 (planning/reports/UIREVIEW-DAW-E10-fix.md, findings N1–N5). Held under the review-loop cap; the manager re-queues it. No new UIREVIEW after this task unless the manager queues one.

## Platform fit
Reuses: existing TakeLanesPanel, shared button/field components, design tokens. Registers: nothing new. Specialised: Music Studio takes panel. Tests: in-app check uireview-daw-e10.mjs. New shared pattern: no.

## Checkpoints
1. **N1 (medium)** — Takes panel: Clear comp, Crossfade (samples) and Curve visible again without scrolling at 1366x768 and 1440x900 (as before 4b328a3f). Cause: `.take-regions { width: 100% }` (styles.css:746) forces the actions onto their own row. Keep the L4 aligned subgrid columns. Done when: check output `takesInView` has `comp-clear-trk-1: true` and `comp-fade-trk-1: true` at 1366x768 and `regionAligned: true`; Read fix shots takes-mirage/hc/light at both sizes.
2. **N2 (low)** — Empty Takes panel (Vocal recording project, no takes): one short empty-state line ("Record on this track to create takes.") instead of only a disabled Clear comp. Done when: newly shot vocal-project image shows the line; Clear comp stays disabled.
3. **N3 (low)** — Takes heading names the track whose takes are shown and follows the selected take-lane track (Lead vocal / Harmony vocal); help page says so. Done when: check selects Harmony vocal and heading reads "Harmony vocal takes".
4. **N4 (low)** — "Earlier recording passes are saved as take lanes…" notice: dismissible / first-use only, remembered per profile (owner rule 2026-11-08 02:29). Done when: after dismiss and reopen of the project the notice stays hidden.
5. **N5 (low, optional)** — At 1440x900 the Takes panel may use the empty band under the editor tab bar; only if it is a small CSS change in the take-lane rules, otherwise record "not done" in the report.
6. Re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e10.mjs` (all 7 themes × 1366x768/1440x900), Read the changed shots, `npm run typecheck`, the relevant tests, full `npm test` before the commit (CSS change rule). Report planning/reports/FIX-DAW-E10-polish.md; commit `(Claude)`.

## Must-not-regress
M1 keyboard comp focus (focusAfterDown1/2, focusAfterDelete on the region row), Vocal template names, Ctrl K "Pitch correction…", used-take highlight, aligned region columns, E9/E9b Stretch & pitch group, unique accessible names, 7-theme readability.

## Manager decisions (already made by the reviewer)
- N1 is the only medium finding; the others are low and may be split off if the session runs short.
- Empty-state line is allowed (it is state, not a permanent hint).
- No change to the comp model, template, or command registry.
