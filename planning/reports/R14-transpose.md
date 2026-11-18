# R14-transpose — Transpose / key change (MIDI + whole-clip audio; monophonic-only note-level audio pitch)

Agent: claude-opus
Result: done (both checkpoints met: fixtures PASS, no polyphonic path, help documents the monophonic limit, COVERAGE updated). The Transpose controls are NOT mounted in the app — that needs files outside `Owns:`, so the feature stays partial for users until follow-up R14-transpose-b.

## What / why
- `src/shared/music/transpose.ts` (new, pure, control plane only):
  - `transposeMidiCommand(clips, clipIds, semis, mode)` — every note of the chosen MIDI clips moves by whole semitones as ONE undo batch (`putClip` per clip); the clip's `musicalKey` root moves with it. Out-of-range notes refuse the whole edit by default; `mode: 'fold'` moves them by octaves into 0..127. Drum clips (`drumPatternId`) are refused. Limit ±48.
  - `planAudioTranspose(section, clipId, semis)` — whole-clip audio pitch change: adds the interval to the clip's DAW-E9 stretch settings and returns the normal `planStretch` result (same render, cache key, `stretchCommand` undo path; ratio, warp markers and pitch-correction tune kept). Limit = stretch engine ±24 total.
  - `transposePitch`, `transposeMusicalKey`, `transposeKeySigText` helpers (project key text root moved, rest of the text kept; there is no setKeySig command so the project `keySig` itself is not written).
  - `POLYPHONIC_NOTE_EDIT = false`: no polyphonic chord-note editing path (patent checklist §A). Note-level audio pitch remains the existing monophonic Pitch correction (`pitchCorrect.ts`).
- No native code needed: the audio pitch path is the existing offline E9 stretch (main process), never the RT thread.
- Help: `docs/help/music/transpose.md` (new) documents the monophonic limit, ranges, drum refusal, no formant preservation, and states truthfully that the Transpose controls are not in the app yet (points to Stretch & pitch / piano roll today). COVERAGE R14-transpose row updated (release 1.6.16, both pages, status partial).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/transpose.test.ts` → tests 7, pass 7, fail 0.
- `npm run typecheck` → clean (`tsc --noEmit`, no output).
- Full `npm test`: see the "Full suite" line below.

## Notes for the manager
- COVERAGE.md had another agent's STAGED hunk (R14-anchor row, from the stray R13-CM-wave1 work). To keep it out of this commit I committed only my row via `git commit --only`, then restored their line in the working tree; it is now UNSTAGED (still present in the file), not lost.
- Must-not-touch includes planning/queue*, so the follow-up is written below instead of as a queue file. Manager: file it.
- No automation id added.

## Follow-up (Manager: file as planning/queue/R14-transpose-b.md)
```
Status: ready
Model: opus
Agents: claude-opus
Id: R14-transpose-b
Release: 1.6.16
Lane: A
Size: small
Depends: R14-transpose
Owns: src/renderer/src/components/music/TransposeControls.tsx, src/renderer/src/components/music/MusicInspector.tsx (mount only), src/renderer/src/components/music/PianoRoll.tsx (mount only), src/shared/commands.ts (one command id), docs/help/music/transpose.md, docs/help/COVERAGE.md (R14-transpose row), test/transpose*.test.ts, planning/app/checks/r14-transpose.mjs, planning/reports/R14-transpose-b.md
Must-not-touch: stable checkout/data; runner/release scripts; src/shared/music/transpose.ts semantics; polyphonic note editing
Patent: pitch correction = monophonic only (PATENT-CHECKLIST §A); whole-clip transpose only
Tests: npm run typecheck; test/transpose.test.ts; full npm test + build before last commit

# Goal
Mount Transpose in the UI using the shipped engine (src/shared/music/transpose.ts).

## Checkpoints
1. TransposeControls (shared ui components/tokens only): interval stepper (±semitones), "Fold out-of-range notes by octaves" checkbox, Apply. MIDI clip selected → transposeMidiCommand (one undo); audio clip → planAudioTranspose then the existing clip-stretch store job (store/clipStretch.ts). Refusal reasons shown inline. Done when it works on both clip kinds in the harness.
2. Register one command "Transpose…" in the command registry (Ctrl K finds it). Done when Ctrl K lists it.
3. Help page: replace "not in the app yet" with the real steps + 1-2 harness screenshots; COVERAGE row → present/tested. UI self-review vs ux-guidelines. Done when shots committed.

## Manager decisions
- Placement: Inspector group "Transpose" for audioClip and midiClip (same InspectorGroup pattern as Stretch & pitch).
```

## Full suite
- `npm test` (once, before the last commit): tests 5925, pass 5914, fail 1, skipped 10. The one failure is pre-existing and not from this task:
  `✖ repository UI layer allowlist is current (ratchet passes on the real tree)` (test/architectureScaffolding.test.ts:115) — `added: [{ file: 'src/renderer/src/musicVideo/assistState.ts', rule: 'renderer file is outside a known layer folder …' }, …]`, i.e. the stray staged src/renderer/src/musicVideo/ (Manager: unstage + delete, as in earlier reports).
- `npm run build`: ✓ built (main, preload, renderer).
- `npm run test:native`: not run (native/ not changed).

## UI self-review
No UI added in this task (engine only); see follow-up R14-transpose-b.

## Autocheck re-run (2026-11-18, Agent: claude-opus)
Runner autocheck after 390d889..11b13a7: typecheck exit 0, lint:boundaries exit 1. The log's only FAIL lines are:
`FAIL new layer violation src/renderer/src/musicVideo/assistState.ts`, `.../cmWave1.ts`, `.../MusicVideoAssists.tsx` ("renderer file is outside a known layer folder").
`git status` shows these as `A` (staged, never committed; `git log -- src/renderer/src/musicVideo` is empty) — another agent's uncommitted work, outside this task's Owns. Agents cannot delete/move files, so this task cannot make the check pass. No code changed.
**Manager:** unstage + delete (or move into a layer folder) `src/renderer/src/musicVideo/{assistState.ts,cmWave1.ts,MusicVideoAssists.tsx,musicVideoAssists.css}`, then mark R14-transpose done and file R14-transpose-b. Loop risk: every note commit re-triggers this autocheck.

## Autocheck run 3 (2026-11-18, Agent: claude-opus)
Autocheck after 11b13a7..fe73aa4 (log autocheck-A-20261118-010659.log) has the same three FAIL lines (lines 32-34). `git status --short -- src/renderer/src/musicVideo` still shows the 4 files as `A` (staged, uncommitted). Nothing changed; no code changed. Result: blocked on the Manager action above. To stop the loop, the runner should not re-queue this task until those files are gone.
