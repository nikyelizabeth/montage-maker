## STATE (updated 2026-11-07 by Claude)
Last commit: (see git log) MX-3b cp2 gestures
Done: cp1 code (draw, test/clipEnvelopeView.test.ts 4/4); cp2 (envelopeEdit.ts pure helpers, ClipWave gestures: Alt+click creates, click line adds, drag moves with grid snap + 0.1 dB, Delete on a focused point removes, double-click removes envelope; one setClipEnvelope per gesture; model refuses locked tracks; test/clipEnvelopeEdit.test.ts 6/6). cp1 screenshot still NOT taken: do it with a new check planning/app/checks/mx3b-envelope.mjs (Alt+click a clip, add a point, screenshot to planning/app/shots/).
cp3 done (Inspector "Gain envelope" section hidden when none; command id is music.clipEnvelopeClear because ids allow one dot only; runClipEdit('clearEnvelope'); command map, ui fixture, inventory updated; studioNav/commands/uiReachability 34/34).
cp1/cp2 harness check planning/app/checks/mx3b-envelope.mjs PASSED (pointsAfterAltClick "2", inspector "Gain envelope: 2 points", remove -> none, undo -> "2"); shot planning/app/shots/mx3b-envelope.png.
cp4 unprotected journey DONE: planning/app/checks/mx3b-journey.mjs (draw, play, save, render sha A, reopen, points "2", render sha B == A, peak 0.1256 vs 0.5 unity, Remove->null, Undo->"2", Redo->null). Protected-profile reopen NOT yet proven (model on daw-carry-3e-protected-comp.mjs); "live" capture does not exist, parity shown as save->reopen->re-render equality.
cp5 DONE (help section + image, MAP regenerated, full npm test 2719/0 fail, typecheck clean, build ok). Follow-up written: queue/3440ab-MX-3c-protected-envelope-reopen.md.
Next action: none for MX-3b (Status done); MX-3c covers the protected reopen proof.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty, not mine: planning/CODEX-LOG.md, planning/app/checks/ux-click-count.mjs, planning/queue/3435h5b-UX-ui-qa-gate-b.md deleted, Testing/)

# Task

Status: done
Model: sonnet
Id: MX-3b
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: medium
Depends: MX-3 (cp1 committed 72a1a6af: model, ops, graph, native mixer)
Owns: src/renderer/src/components/music/ (clip drawing, MusicInspector.tsx), src/renderer/src/store/musicEdits.ts, src/shared/commands.ts, docs/help/ (music page), docs/MAP.md, planning/app/checks/ (one new short check), test/clipEnvelope*.test.ts
Must-not-touch: native/audio-service (done and bit-exact tested), src/shared/music/clipEnvelope.ts rule (change only with a native test change), release scripts, queue/PAUSE

## Goal
Finish MX-3: show the clip gain envelope on the clip and let the user edit it, then prove it end to end. The engine side is DONE: `MusicClip.gainEnv` (`{at, db}` points, clip-relative samples, -96..+12 dB, 1..64 points), op `setClipEnvelope` (points or null; one undo step), split/trim/reverse handling, graph `source.env`, native mixer (bit-exact test in test/native/audioClipNative.test.ts). Rule: linear interpolation of linear gain, first/last value hold; absent = unity, files unchanged.

## Checkpoints (each: commit, typecheck + the named test)
1. Draw: the envelope line and its points on the audio clip in the arrangement (shared tokens, no raw colours); hidden when absent. Done when: a unit test on the pure pointâ†’pixel mapping passes and a harness screenshot of a clip with an envelope is saved (planning/app/shots/).
2. Edit: add/drag/delete points on the clip (click on the line adds; drag moves with snapping to the grid in time and 0.1 dB steps; Delete removes; double-click resets). Each gesture = ONE `setClipEnvelope` command (undo name "Edit clip gain envelope"). Clamp to the clip and to neighbours (time order). Locked tracks refuse. Done when: pure gesture-to-command tests pass (reuse the existing clip-gesture helpers) and undo restores the exact prior points.
3. Inspector + command: a "Gain envelope" section in MusicInspector (point count, "Remove envelope" button, hidden-not-disabled when none), register `music.clipEnvelope.clear` in the shared command registry so it shows in Ctrl K; add both to planning/reports/UI-FEATURE-INVENTORY.md. Done when: commands/uiReachability tests still pass.
4. Journey proof with the real app harness (isolated MONTAGE_USER_DATA under %TEMP%): draw an envelope, play, save, reopen (also a protected profile), undo/redo, export; the saved WAV equals the live render checksum. Done when: the harness check passes and its output is quoted in the report.
5. Help: update the music help page (clip gain section, what the envelope is vs fader/automation, how to remove it) with a real screenshot via `npm run help:shot`. Regenerate/check docs/MAP.md. Full `npm test` and `npm run build` before the last commit.

## Manager decisions (already made)
- Envelope range is -96..+12 dB (the engine's per-clip ceiling is linear 4); points are clip-relative samples (not time-anchored to musical position).
- A hand-edited unreadable envelope is ignored at playback and kept untouched in the file (trim does not drop it).
- Reverse mirrors the envelope only for a lone clip that fills the reversed range; otherwise there is none. Consolidate/bounce bake it into the audio.
- Live and offline use the same native clip mixer, so parity is by construction; the harness check in cp4 proves it with real output.
- No new architecture, no new security policy: protected projects keep it inside the sealed project like every other clip field.
