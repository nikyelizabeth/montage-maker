# DAW-D12b report (drum step editor and MIDI conversion)

Agent: claude (Haiku 5.5)
Lane: A (montage-maker-dev, develop)
Result: done (all five checkpoints; limits listed below)

## STATE (updated 2026-11-07 by claude)
- Last commit: cp4 88505af7 (playback check); cp5 commit follows (help page, HANDOFF, MAP, subject "DAW-D12b cp5")
- Done: cp1 storage, cp2 conversion, cp3 editor UI + in-app check, cp4 playback check (limits recorded), cp5 help page, HANDOFF entries, MAP regenerated, full npm test and build
- Next action: none for this task. Open items in HANDOFF "Unresolved issues" (DAW-D12b)
- Failing: none
- Files in progress (uncommitted): none from this task

## Commits (in order)
- cddab471 cp1 storage
- f35e6f64 cp2 conversion
- 7906c0a7 cp3 editor UI
- 88505af7 cp4 playback check
- cp5 commit: help page, HANDOFF, MAP, README link (sha in git log)

## Final checks (actual output)
- `npm test`: `ℹ tests 2731`, `ℹ pass 2730`, `ℹ fail 0`, `ℹ skipped 1` (full output saved by the tool; the counts are from its summary).
- `npm run build`: ok (`✓ built in 525ms` for the renderer).
- `npm run typecheck`: `tsc --noEmit` clean.
- `npm run docs:map`: `Generated docs/MAP.md (1193 inventoried files).`

## Decisions and deviations (summary)
- Seed: project `drumSeed` is absent = "0" and has no UI (decision; playback seed = `drumSeed|patternId`).
- Conversion places the clip at the end of the drum track's existing clips.
- Added `addDrumTrack` (no drum track could be created before).
- `DrumEditor.css` and `LowerPanel.tsx` / `lowerPanel.ts` edits are outside the Owns list (needed for the tab and grid styling).
- CHECKLIST.md not changed: Phase D is complete and no DAW drum row exists there; the drum work is tracked under 1.6.8 in the roadmap.
- Harness check files under gitignored `planning/app/checks/` were force-added, matching the other checks in the repo.
- Leftover: `planning/app/checks/codex-drum-probe.mjs` (temporary; `rm` refused by the sandbox). Delete by hand.
- Failing: none
- Files in progress (uncommitted): none from this task (the working tree had runner-owned planning files dirty on entry: CODEX-LOG.md, CODEX-TASK.md, planning/app/checks/ux-click-count.mjs, deleted queue files, untracked Testing/; not committed by this task)

## Checkpoint 1: storage (done)
- `drumPatterns` optional list on the music section (`src/shared/music/model.ts`), format version 1, validated by `validateDrumPatternList` (cap `DRUM_LIMITS.patterns` = 32, unique ids, each pattern through `validateDrumPattern`).
- Commands (all undoable, one step each): `addDrumPattern`, `addDrumRow`, `setDrumStep` (patch of on/velocity/probability/ratchet). Undo names: "Add drum pattern", "Add drum row", "Toggle drum step", "Set drum step ratchet", "Set drum step probability", "Set drum step velocity".
- Refusals return a plain reason (bad ratchet, probability, velocity, on flag, duplicate ids, missing pattern or row, step index out of range). The section is never changed on refusal.
- Unknown fields on pattern, row and step survive save, reopen and edit.
- Pure helpers in `src/shared/music/drumPattern.ts`: `setDrumStep`, `validateDrumPatternList`, `DrumStepPatch`.

### Tests (actual output)
`node --import ./test/ts-hooks.mjs --test test/drumPatternStore.test.ts test/drumPattern.test.ts`
```
ℹ tests 12
ℹ pass 12
ℹ fail 0
```
`node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts`
```
ℹ tests 15
ℹ pass 15
ℹ fail 0
```
`npm run typecheck`: `tsc --noEmit` completed with no errors.

## Checkpoint 2: conversion to a MIDI clip (done)
- Command `drumPatternToMidiClip {patternId, trackId, clipId, startTick, cycle?}`: one undo step ("Convert drum pattern to MIDI clip"). It creates a MIDI clip on a `drum` track through the existing MIDI `putClip` path, so arrangement placement is the clip's `startTick`.
- Command `addDrumTrack {id, name}` (type "drum", data only): no drum track could be created before, so the conversion needed one.
- Notes come only from `drumPatternMidiNotes`, which wraps `drumPatternEvents` (channel 10, index 9, GM drums). Clip length is one cycle (`length * stepTicks`).
- Seed: `drumPlaybackSeed(s, patternId)` = `${drumSeed ?? "0"}|${patternId}`. `drumSeed` is a new optional text field on the music section (up to 64 characters), validated and kept. **Decision:** there is no UI to change it yet; it stays "0" until a project setting is added (not in this task's scope).
- Refusals: non-drum track, existing clip id, pattern without hits, missing pattern.
- Test output: `node --import ./test/ts-hooks.mjs --test test/drumPatternStore.test.ts test/drumPattern.test.ts test/musicModel.test.ts` gave `tests 29, pass 29, fail 0`. `npm run typecheck` is clean.

## Checkpoint 3: editor UI (done)
- New tab "Drum rack" in the lower panel (`lowerPanel.ts` LOWER_TABS, `LowerPanel.tsx`); the Clip editor pane stays hidden on this tab.
- `DrumEditor.tsx`: pattern select, New drum pattern, Add drum track (when none), Add kick / snare / closed hat, Convert to MIDI clip (places the clip at the end of the drum track), step grid (shared `Button selected`, `aria-pressed`, label with state), step settings (shared `Select`s for ratchet, probability, velocity), keyboard: arrows move, Space on/off, Shift+Up/Down velocity, R ratchet, P probability. Pure rules in `drumPattern.ts` (`nextDrumProbability`, `nextDrumRatchet`, `stepDrumVelocity`, `moveDrumCursor`).
- Every edit is one command: undo names "Toggle drum step", "Set drum step ratchet", etc.
- Playback label: "Pattern playback is not available yet"; conversion to a MIDI clip is the only way to hear it (cp4 checks that path).
- Deviations: `DrumEditor.css` (new, in components/music) for the grid layout, using tokens only; `LowerPanel.tsx` and `lowerPanel.ts` edited for the tab (outside the Owns list, one line each in spirit).
- Unit tests: `node --import ./test/ts-hooks.mjs --test test/drumPatternKeys.test.ts` gives `tests 4, pass 4, fail 0`. With the other drum and lower panel tests: `tests 36, pass 36, fail 0`. `npm run typecheck` is clean.
- In-app check: `planning/app/checks/codex-drum-editor.mjs` via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-drum-editor.mjs`. Output: step 1 off then on (Space), ratchet 1 then 3 (R twice), `visibleAfterScroll.onTop: true`, saved file, after reopen `on: "1"`, `ratchet: "3"`, `ok: true`. Screenshot: `planning/app/shots/codex-drum-editor.png` (the editor visible above the mixer).
- Pre-existing layout issue (not changed here): `.mixer` is `position: sticky; bottom: 0; z-index: 3` in `styles.css`, so at the default scroll it covers the lower panel body (measured: body 660-940, mixer top 670). The check scrolls the lower panel to the top first. Same overlap in `planning/app/shots/daw-lower-open-1280x800.png`. Recorded for HANDOFF "Unresolved issues"; not fixed here (outside this task).
- Leftover: `planning/app/checks/codex-drum-probe.mjs` (temporary layout probe). Deleting it was refused by the sandbox; it is under gitignored `planning/` and is not committed. Remove it by hand.

## Checkpoint 4: playback through the D10 instrument path (done, with limits)
- Check: `planning/app/checks/codex-drum-play.mjs`, run with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-drum-play.mjs`.
- Node side (same modules as the app): 8 `drumPatternEvents` events for seed `0|beat` (the clip's seed) give a clip with 8 notes at the same ticks. `buildInstrumentScore` (the function `instrumentLive.ts` sends to the live engine) gives 16 wire events: 8 `noteOn` and 8 `noteOff`.
- App side: the project opens, `playback.sync` returns ok, `transport play` returns ok, and `debugAdvance` runs the clock past the clip end (`samplePosition` 66240 at 48 kHz, `playing: true`, `syncState: "locked"`, `xruns: 0`). No `onInstrumentNotice` event. Stop returns.
- Video-only: `planning/app/checks/pq9b-video-only-no-services.mjs` gave `"pass": true`, `"helperProcesses": []`.
- Limits recorded: the clock was the null clock (`clockSource: "null"`, `debugNull`), not a real output device; the engine's own event counter is not exposed to the harness, so the event equality is checked on the score the engine receives, not on the engine's counter. No hardware audio output was tested here. Live latency: 0 samples output, 0 input (null clock).
- Test output: `node --import ./test/ts-hooks.mjs --test test/drumPatternStore.test.ts` covers the generator/clip equality (the same unit test as cp2).

## Not done yet
- cp5 editor UI and in-app harness check (`planning/app/checks/codex-drum-editor.mjs`) with screenshot
- cp4 playback and export check through the D10 path (`planning/hw.ps1 check`)
- cp5 help page, HANDOFF and CHECKLIST, MAP regeneration, full `npm test` and `npm run build`
