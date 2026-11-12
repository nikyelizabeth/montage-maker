## STATE (updated 2026-11-12 by Claude)
Last commit: (this commit) 1.6.11 ux: UX-shared-curve-editor-b cp2+cp4
Done: cp2 (automationOps.ts + MusicCommand wiring, test/automationOps.test.ts 5/5), cp4 (automationClipboard.ts, test/automationClipboard.test.ts 4/4; ClipKey.prop widened with 'pan')
Next action: cp1 extract shared curve component from KeyframeLane.tsx into components/curve/, then cp3 Arrangement automation rows (arr-auto-row) using it + musicCommand ops, cp5 shots/help/UIREVIEW/report
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-shared-curve-editor-b
Release: 1.6.11
Lane: A
Size: medium
Depends: UX-shared-curve-editor
Owns: src/renderer (KeyframeLane, music/Arrangement automation lane, ui), src/shared/music/automationLane.ts, src/shared/montage/keyClipboard.ts, src/main (only what this needs), test/, docs/help
Must-not-touch: native/ audio callback code

## Goal
Finish SE-5 (roadmap/ADDENDUM-COMBINED-MUSIC-VIDEO-2026-11-07.md). Part 1 shipped (keyClipboard.ts, Ctrl+C/Ctrl+V and menu in KeyframeLane, help video/keyframe-lane.md). Remaining: the Music Studio arrangement automation lanes (Arrangement.tsx, `arr-auto-row`) are read-only polylines; make them use the same handles, multi-select, easing presets and clipboard as the keyframe lane.

## Checkpoints
1. Extract the pointer/selection/easing-menu behaviour of KeyframeLane into a shared component (src/renderer/src/components/curve/) that takes rows of `{id, t, v, e}` points and callbacks; KeyframeLane uses it with identical behaviour (existing keyframes tests + harness unchanged). Done when: keyframes.test.ts passes and a lane harness check shows the same drag/box-select/menu.
2. Add automation point ops (add/set/move/remove, one undo step each, via the op registry with check functions) for `AutomationCurve` in src/shared/music/automation.ts; validate with validateAutomation caps. Done when: a test covers each op, undo and the caps.
3. Arrangement automation rows use the shared component (diamonds, drag, box select, easing menu, Delete); musical vs absolute anchoring preserved. Done when: a harness check edits a point and undo restores it.
4. Clipboard between video keys and audio automation (volume and pan; time via the tempo map for musical anchors). Done when: a unit test pastes volume keys from a clip onto a track curve and back, values equal.
5. Screenshots in all themes (mirage, studio, hardware, light, gray, pink, hc), help page update, UIREVIEW task queued (3554eb1-UIREVIEW-UX-shared-curve-editor-b.md), report planning/reports/UX-shared-curve-editor-b.md.

## Manager decisions
- Keep the lane's existing look; no new visual direction. Behaviour preserved; reachability test must pass.
- Paste skips properties the target cannot animate and says how many (already implemented in planPaste).
