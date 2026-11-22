# TL-retime-ui — speed curve editor in the Clip Inspector
Agent: Claude
Result: done (with the deviations below)

## What
`Speed` group of the Clip Inspector gets a "Speed curve (ramp)" section for ONE selected video clip (SF-1 ramp from TL-retime-map):
presets (Slow down, Speed up, Slow-mo dip, Fast-slow-fast), a draggable/keyboard-editable SVG curve, numeric time/speed per key,
Add/Remove key, Reset. Edits are a local draft; the consequence line (new clip length with ripple, or video used without it, and
"sound is off while ramped") updates live; **Apply** is one undo step (`applyRamp` in `store/clipEdits.ts` -> `setClipRamp`), **Remove ramp** clears it.
Any scope with ramped clips shows a "speed curve" badge text in Speed (Quick/Standard/Pro unchanged: same inspector, no hidden data).

## Files
- `src/renderer/src/components/SpeedRampEditor.tsx` (new), `speedRampMath.ts` (new, pure), `ClipInspector.tsx` (SpeedFields), `store/clipEdits.ts` (`applyRamp`)
- `test/speedRampMath.test.ts`, `planning/app/checks/tl-retime-ui.mjs`, shots `planning/app/shots/tl-retime-{draft-mirage,applied-mirage,draft-light}-1366x768.png`
- `docs/MAP.md` regenerated.

## Checks (real output)
- `npm run typecheck`: clean. `npm run design:check`: OK. `npm run lint:boundaries`: warnings only (pre-existing). `npm run ui:inventory`: complete.
- `node --import ./test/ts-hooks.mjs --test test/speedRamp.test.ts test/speedRampMath.test.ts`: tests 16, pass 16, fail 0.
- `npm run build` then `hw.ps1 check planning/app/checks/tl-retime-ui.mjs 1366x768`: all PASS, `tl-retime-ui ok`
  (preset draft changes nothing; Apply -> 5 keys, length 3 -> 3.233 s; one Ctrl+Z restores 3 s and no ramp; Reset leaves the project untouched).

## Deviations / not done
- Harness ran on the primary window at 1366x768 in Mirage + Light only; desktops 2/3/4, other scales and the other themes were NOT shot.
- No new registry command (`clip.*ramp`): the section is inspector-only; Ctrl K / menu entries for ramps are a follow-up. Nothing added to exposed-commands.json.
- Own SVG editor, not CurveLane/KeyframeGraph: those are time-only diamond lanes / keyframe-model bound; speed needs Y drag. Uses tokens + shared `Button`.
- Minor polish: at 1366x768 the "s"/"×" unit label wraps under the number field. Multi-clip scope shows the badge only (editor needs exactly one clip).
- Full `npm test` not run (not the last A task of the stage by my knowledge). Help page for this UI belongs to TL-help-tutorials (lane B).
- Pre-existing dirty files in the tree (planning shots, docs/HEALTH.md etc.) were left uncommitted.
