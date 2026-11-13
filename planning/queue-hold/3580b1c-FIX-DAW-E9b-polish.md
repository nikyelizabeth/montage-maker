# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-DAW-E9b-polish
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E9b-fix
Owns: src/renderer/src/components/music/ClipStretchControls.tsx, planning/app/checks/daw-e9-stretch.mjs, planning/app/shots/daw-e9-*, planning/reports/FIX-DAW-E9b-polish.md
Must-not-touch: native/, src/main/, src/shared/music/ (DSP, model, warp plan), project format, undo, cache, styles.css tokens, any baseline

## Goal
Low items left after the last DAW-E9b review round (planning/reports/UIREVIEW-DAW-E9b-fix.md, verdict PASS), held by the review-loop cap (visual polish v5). Screen: Music Studio › Clip tab › Stretch & pitch group, warp-marker rows.

## Platform fit
Reuses: shared InspectorGroup, TextField, Button, `ui-inspector-row`, existing spacing tokens. Registers: nothing new. Specialised: none. Tests: daw-e9-stretch check + existing clipStretch tests. New shared pattern: no.

## Checkpoints
1. (low, N2) Vertical rhythm: give the first marker row the same gap above its label as the main row has above "Stretch (× length)" (≈ one spacing token, no raw px), so the summary line and the marker label no longer read as one block. Done when: 1440x900 and edited 1366x768 shots show a visible gap; check `pass: true`.
2. (low, N1) After Add marker, scroll so the new row is visible AND the "Stretch & pitch" heading stays visible when both fit in the panel (e.g. scroll the group to `start` when the group height fits, else `nearest`). Done when: the edited 1366x768 shot shows the heading uncut or, if it cannot fit with the row, the report says so with the measured heights; check keeps `afterAdd.inside: true`.
3. (low, N3, optional) "Length 5 s · source offset 0 s" in the Clip tab: if this line is owned by ClipStretchControls, change "source offset" to "offset in original"; if it lives elsewhere, record "not done — outside Owns" in the report. Help page untouched unless wording changes.
4. Report with a difference table, typecheck, clipStretch tests, and the check output quoted.

## Manager decisions (already made by the reviewer)
- No further UIREVIEW round (cap reached). The manager signs off from the report.
- Labels stay "Stretch & pitch", "Apply stretch", "Remove stretch", "Add marker", "Remove marker"; the marker field's name stays its visible label (WCAG 2.5.3); testids unchanged.
- Number format stays trimmed (≤3 decimals).
