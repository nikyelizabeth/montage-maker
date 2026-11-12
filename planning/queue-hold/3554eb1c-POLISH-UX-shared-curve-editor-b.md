# Task

Status: queued
Model: opus
Agents: claude-opus
Id: POLISH-UX-shared-curve-editor-b
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-shared-curve-editor-b-fix
Owns: src/renderer/src/components/curve/CurveLane.tsx, src/renderer/src/components/music/AutomationLane.tsx, src/renderer/src/components/music/Arrangement.tsx (automation lane header only), src/shared/music/automationLane.ts, src/renderer/src/styles.css (.kf-* / automation lane rules only), test/arrangementView.test.ts, planning/app/checks/ux-curve-lane.mjs, docs/help/music/view-modes.md, docs/help/music/images/
Must-not-touch: native/, src/main/, project format, keyframe/automation data model, any baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/arrangementView.test.ts test/automationOps.test.ts test/keyClipboard.test.ts test/keyframes.test.ts; harness planning/app/checks/ux-curve-lane.mjs (via planning/hw.ps1 check)

# Goal
Low-severity visual polish left open by the second review of the shared curve lane (planning/reports/UIREVIEW-UX-shared-curve-editor-b-fix.md). Review-loop cap: held here; the manager re-queues it if wanted. Every item is low; none blocks a release.

## Platform fit
Reuses: CurveLane (shared), kf-* tokens. Registers: nothing new. Specialised: automation lane header in the Music arrangement. New shared pattern: no.

## Checkpoints
1. Line colour: decide one rule for both lanes (accent in both, or the track colour for music automation with the accent for selected points). Record the choice in planning/design/DESIGN-DECISIONS.md. Done when: the video and music shots show the chosen rule in all 7 themes and HC contrast stays readable.
2. Volume vertical resolution at M height: map volume to the lane with a dB-aware range (for example −36..+6 dB clamped, or a fader-law mapping) so −12/0/−6/−18 dB spans clearly more than 8 px in the 40 px lane. Keep the y↔value round trip exact. Done when: an arrangementView test asserts the new mapping round-trips and the shot shows a readable shape.
3. Music lane header parity: show the point count / selected count (as the video lane's "n keyframes, m selected") in the automation lane label or its tooltip. Use a tooltip if space is tight; no hint line. Done when: harness asserts the text.
4. Video keyframe lane double-click: either support double-click add (adds a key of the lane's property at that time, one undo step) or leave it and document the difference in docs/help. Prefer adding it if the keyframe ops already allow it. Done when: harness asserts the behaviour or the help page states it.
5. Evidence: re-shoot the music shot with the playhead away from the selected point; add one shot with keyboard focus on the lane (focus ring visible) in mirage and hc. Done when: the shots exist and are read.
6. Near-t0 overlap (optional): when two points within one glyph width are both nudged by keepInside, keep the later one on top and selectable. Done when: a harness check grabs a point at t=0.02 s next to a t0 point.

## Manager decisions (from the reviewer)
- Time-0 glyph nudge (fix b96367e1) is accepted. Do not pad the arrangement.
- 7 px value inset is accepted. Checkpoint 2 changes only the value→y mapping range, not the inset.
- Tooltips only, no on-screen hint lines (owner 2026-11-08).
- UIREVIEW after this task only if it changes what the screen looks like (checkpoints 1–3), following the review-loop cap.
