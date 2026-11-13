# UX-shared-curve-editor-b
Agent: Claude
Result: done

## Journey status
No journey stage regressed. Newly possible: a Music Studio user can draw and edit volume/pan automation in the arrangement (add, move, ease, copy/paste, delete, undo) instead of only viewing it.

## What (SE-5 finished)
- cp1 shared component: `src/renderer/src/components/curve/CurveLane.tsx` (pointer, selection, box select, easing menu, custom curve popover, Delete / Ctrl+A / Ctrl+C / Ctrl+V). `KeyframeLane.tsx` now uses it with the same classes and behaviour. Gestures listen on `window` (not only pointer capture), so a drag survives the re-render that selecting a point causes.
- cp2 ops: `src/shared/music/automationOps.ts`, wired into `MusicCommand` in `model.ts`: `automationAddPoint` (can create the curve), `automationSetPoint`, `automationMovePoint`, `automationRemovePoint` (last point removes the curve). One command = one undo step; values clamped to the property range; `validateAutomation` runs on the result (caps 256 curves / 4096 points, strictly increasing positions); a locked track refuses.
- cp3: `src/renderer/src/components/music/AutomationLane.tsx` replaces the read-only svg in `Arrangement.tsx`; keeps the polyline (data-testid `arr-automation-line`), adds diamonds, drag (snaps to playhead and other points), box select, easing menu, Delete, double-click to add. Musical anchors move by ticks through the tempo map, absolute by samples. Helpers in `automationLane.ts` (`planAutomationMove`, `yToValue`, `pointSample`, `posAtSample`).
- cp4 clipboard: `src/shared/music/automationClipboard.ts` (`copyAutomationPoints`, `planAutomationPaste`) over the shared `KeyClip` (`keyClipboard.ts`: `ClipKey.prop` widened with `pan`; video items skip pan and count it). `keyframeEdits.ts` exposes `getKeyClip` / `setKeyClip`. Volume keys: clip -> track curve -> clip give equal values (tested, absolute and musical).
- cp5: harness check `planning/app/checks/ux-curve-lane.mjs`, 14 shots, help pages `docs/help/music/view-modes.md` (automation lane no longer "read-only") and `docs/help/video/keyframe-lane.md`, UIREVIEW queued, MAP regenerated. `scripts/qa-ui/control-allowlist.json`: KeyframeLane 2 -> 1, CurveLane 1 (the diamond button moved; no net growth).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/automationOps.test.ts`: tests 6, pass 6, fail 0.
- `test/automationClipboard.test.ts`: tests 4, pass 4, fail 0. keyClipboard + keyframes + musicArch2: 30 pass, 0 fail. arrangementView: pass.
- `npm run typecheck`: no errors. `npm run build`: ok. `npm run docs:map:check`: "docs/MAP.md is current." `npm run lint:boundaries`: WARN only (pre-existing), ratchet ok.
- Full `npm test`: tests 4067, pass 4063, skipped 3, cancelled 0, fail 1: `test/ui/qaUi.test.ts` "raw controls ... CurveLane.tsx: 1 raw controls, allowed 0". Fixed by the allowlist change above; `test/ui/qaUi.test.ts` re-run: 13 pass, 0 fail. No other failure.

## In-app checks (real CDP mouse/keys, isolated data)
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-curve-lane.mjs`: **16/16 passed**. Video lane: 3 diamonds, drag moves a key (2 -> 2.19 s), box select, right-click menu (presets, Custom curve, Copy, Paste, Delete). Music lanes: two shared lanes, drag point 3 s -> 4.5 s and **one Undo restores it**, double-click adds a point (7.5 s) and Undo removes it, Ctrl+C note "Copied 1 point", Delete removes and Undo restores, easing menu on a musical-anchored pan point sets Hold and keeps its position.
Shots (1440x900, 7 themes): `planning/app/shots/ux-curve-lane-video-<theme>-1440x900.png`, `ux-curve-lane-music-<theme>-1440x900.png` (mirage, studio, hardware, light, gray, pink, hc); results JSON `ux-curve-lane-results.json`. I read mirage/light (music) and hc (video): diamonds on the pink curve and the selected (white/black) state are visible; keyframe lane unchanged. Not each of the 14 was opened; the UIREVIEW does that.
Harness note: a first-version failure (drag did nothing on an unselected point) was pointer capture being dropped after the selection re-render; fixed in the component (window listeners), not by retrying in the script.

## Decisions (Codex decision)
- One `automationAddPoint` op creates a missing curve (needed to paste onto a track without a curve), instead of a separate create op.
- Pan copy/paste works pan-to-pan only; video items have no pan, so they skip it and say so (safest).
- Dragging changes time only (like keyframes); the value is set by adding a point at the click height or by the future value drag.

## Deferred / risks (for UIREVIEW or later)
- A point at time 0 draws half-clipped at the lane's left edge (also true for keyframes at 0).
- "Double-click adds a point" is discoverable only through the lane label tooltip.
- Vertical (value) drag of an existing point is not implemented; setting a value exactly needs a new point or the inspector.
- Paste of automation onto a clip sets the clip's volume keyframes; no cross-check of units beyond the shared dB range.

## Follow-ups
`planning/queue/3554eb1-UIREVIEW-UX-shared-curve-editor-b.md` queued (Opus).

## Manager: delete
None.

Commits: 8fce5314 (cp2+cp4), plus the cp1/cp3/cp5 commit that carries this report (see git log, subject "UX-shared-curve-editor-b cp1+cp3+cp5").
