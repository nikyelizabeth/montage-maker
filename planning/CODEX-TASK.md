# Task

## STATE (updated 2026-11-14 by claude-opus)
Last commit: (cp4, this commit) check tag fix + report; cp1 aef8b572c, cp2 1902545f8, cp3 b0af0eba7
Done: cp1, cp2, cp3, cp4 (task done)
Next action: none; follow-up planning/queue/3705a0c-UX-convolution-reverb-own-ir-editor-hints.md; UIREVIEW (queue-hold) can be re-queued by the manager.
Failing: none (full npm test 4979 pass / 0 fail / 7 skipped; test:native 118/0/2; test:rt ALL PASSED; typecheck, build ok)
Files in progress (uncommitted): none (test/j2kProbe.scratch.test.ts is not this task's; left untracked)

Status: done
Output: aef8b572c, 1902545f8, b0af0eba7, + cp4 commit
Model: opus
Agents: claude-opus
Id: FEATURE-convolution-reverb-user-ir-finish
Release: 1.6.12
Lane: A
Size: medium
Depends: FEATURE-convolution-reverb-user-ir
Owns: src/shared/commands.ts (one command entry), src/renderer/src/components/music/fx (ConvIrPanel, convIrImport), src/renderer/src/components/music/InsertStrip.tsx, src/renderer/src/store/convIrImport.ts, src/renderer/src/styles or fx css (only if a layout fix is needed, tokens only), test/, docs/help/music/effects.md, docs/help/music/images/, docs/THIRD-PARTY-AUDIO.md, docs/DAW-FEATURE-MATRIX.md, test/fixtures/ui-feature-inventory.json, planning/app/checks/ (one check file)
Must-not-touch: native/third_party, protected-media store contracts, the protocol 28 `ir` wire format, stable 1.2.0 data
Patent: none known (convolution reverb with user impulse responses is decades-old common practice)

## Goal
Finish the convolution reverb user-IR feature: the engine, main-side loading, data model and editor panel are on develop (report planning/reports/FEATURE-convolution-reverb-user-ir.md â€” read it first). What is left is discoverability (Ctrl K), real screenshots, help, and the full checks.

## Manager decisions (already made, keep them)
- Stored form: `MusicInsert.ir = { source }` naming a `MusicSource`; p7 = source (0 built-in, 1 own file). Unusable file = built-in plays + reason in the editor.
- Wire: protocol 28 field-level `ir { clip, clip2?, channels }` on graph chain positions and setInsert (not a separate message). 4-channel IR = two picked stereo clips.
- IPC lives in `store/convIrImport.ts` (UI-layer ratchet); views call it.
- Never bundle third-party IRs.

## Checkpoints
1. Command: register "Import impulse responseâ€¦" in the shared command registry (`src/shared/commands.ts`) so it appears in Ctrl K; it opens/acts on the open convolution reverb editor (like music.fxOpenEditor). Done when: commands snapshot/registry tests pass and a jsdom/unit test finds the command.
2. In-app harness (MM_TEST_WINDOW_MODE=desktop, isolated MM_DATA): open a project copy, add a convolution reverb, choose Own file, import a generated stereo WAV IR (test fixture written by the check, never planning/ data in tests), show the readout; also a refused 3-channel file. Screenshots 1366x768 and 1440x900 in Mirage and Light, plus one shot per remaining theme reviewed (all-themes gate). Self-check table (element | board/expectation | app | fixed/MISSING) in the report. Done when: check passes and shots are listed.
3. Help: docs/help/music/effects.md convolution section gets the own-file steps (Own file, Import impulse responseâ€¦, limits 12 s / mono-stereo-4ch, protected projects keep it encrypted, fallback message) + real harness screenshots via `npm run help:shot`; remove the "planned" limit line; DAW-FEATURE-MATRIX row; THIRD-PARTY-AUDIO note (user files only, nothing bundled); `npm run ui:inventory` for the feature inventory.
4. Full checks: `npm run build:native` (full, so mm-synth-test relinks), `npm run test:native`, `npm run test:rt`, full `npm test`, `npm run build`, typecheck. Known unrelated failure to re-check and report (not quarantine): test/recordingLock.test.ts "copy.every is not a function". Report planning/reports/FEATURE-convolution-reverb-user-ir-finish.md; Status done; UI review 3591a1 follows.

## Commit rule
One commit per checkpoint, subject ends with (Claude); STATE updated before every commit.

## Manager 2026-11-14 12:45
develop npm test is red: "every planning/app/checks/*.mjs has a // check: registry tag" fails on planning/app/checks/conv-ir-import.mjs (added by this task). Add its // check: tag (see other check files) in your next commit and run the FULL npm test before committing.
