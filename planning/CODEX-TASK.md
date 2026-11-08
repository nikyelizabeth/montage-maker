## STATE (updated 2026-11-07 by claude)
Last commit: 580309ef 1.6.8 DAW: DAW-D13c4 cp1 waveform audition (cp2 commit follows)
Done: cp1 (audition, harness 7/7), cp2 (shared fields in SampleBrowser, allowlist entry removed, qaUi 6/6, loop 7/7, protected 6/7 checks pass)
Next action: cp3 close: help page docs/help/music/sampler.md (Find loop, Apply loop, key analysis deferred, loop playback not native, audition; screenshot sample-loop-found.png via npm run help:shot), HANDOFF, CHECKLIST, matrix row, then full npm test + npm run build once, final commit, report planning/reports/DAW-D13c4.md, CODEX-LOG line, Status done
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: DAW-D13c4
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D13c3 cp1, cp2 done (commits 1b26e987, 393a5ecd)
Owns: src/renderer/src/components/music/SampleBrowser.tsx, src/renderer/src/components/music/SamplerEditor.tsx (audition only), src/main/library/ (preview read path only, no new engine), src/preload/index.ts (those methods only), planning/app/checks/codex-sample-browser-*.mjs, test/ui/ allowlist file, docs/help/music/sampler.md, docs/HANDOFF.md, docs/CHECKLIST.md, docs/DAW-FEATURE-MATRIX.md, planning/reports/DAW-D13c4.md
Must-not-touch: src/main/library/protect.ts, src/main/library/protectedAudioStore.ts, shared cache writers for protected media, src/main/audio* native code, validation rules in analysis.ts, planning/CODEX-TASK.md except Status and STATE, runner files

## Goal
Finish DAW-D13: whole-sample waveform audition from the browser, shared fields instead of the 4 raw controls, then close with help/HANDOFF/matrix and the one full test + build run.

## Manager decisions (already made)
- Done already: `library:loopFind` / `library:loopStored` (on request, in memory, protected results private only, cleared on lock), Find loop button, ZoneLoop control (Apply/Clear, one undoable edit, points scaled to the file rate), harness `codex-sample-browser-loop` 7/7.
- Key analysis is DEFERRED (row added to planning/roadmap/DEFERRED-FEATURES.md, 2026-11-07); the UI keeps "Key: not analysed". Say so in the help page.
- Waveform audition reuses the existing peaks path (`peaksFor` in src/main/audioSources.ts, via the existing `audio:playback:peaks` style request); no new audio engine, no real-time-thread change. Audition playback uses the existing Library preview path; if no such path exists for audio, show the waveform only and say playback audition is a follow-up.
- Zone loop fields stay off the audio wire; native loop playback is a separate task. Say so in the help page.

## Checkpoints (each: typecheck + focused tests, then commit `1.6.8 DAW: DAW-D13c4 cpN ... (Claude)`)
1. Waveform audition from a browser row. Done when a harness check shows a waveform and a play/stop that leaves no background process.
2. Controls debt: SampleBrowser.tsx keeps 4 raw controls (search, tag select, favourites checkbox, tag input). Convert them to the shared fields (keep the data-testid values the harness checks use) and lower the allowlist entry to 0. Done when `test/ui/qaUi.test.ts` passes with no SampleBrowser entry and the existing sample-browser harness checks still pass.
3. Close: help page (Find loop, Apply loop, deferral of key analysis, loop playback not native yet, screenshot sample-loop-found.png via `npm run help:shot`), HANDOFF, CHECKLIST, matrix row, full `npm test` and `npm run build` once before the last commit.


Manager note 2026-11-07 17:01 PT: this is the LAST D13c slice (cap reached). Finish, test, commit. Anything left goes to queue/3440d-DAW-D13b3-slice-audition-and-finish.md under "Hand-off from D13c" - no further D13c follow-up.
