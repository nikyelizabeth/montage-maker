# R12b-stems-midi — track stems + MIDI + multi-format batch (1.6.12)

Agent: claude-opus
Result: in progress

## Journey status
J1 (music: record → edit → mix → export WAV/FLAC/MP3 and stems) — export stage extended: one render can now produce the mix or the
stems in up to 4 formats at once. No passing stage regressed (export/render/MIDI tests 77/77, native stems 3/3).

## cp1 — audit of D17/D15 vs the DAW-F stems/MIDI acceptance

Sources: `planning/roadmap/drafts/1.6.12/3608-F-stems-midi.md` (acceptance: "Stems sum within declared tolerance; MIDI tempo/controllers/
names round-trip"), `source-acceptance.txt` line 237 ("… mixdown, stems, track exports, MIDI export, and batch variants"), line 140/155
(music-only song, MIDI file or stems with no video).

| Requirement | Today (before this task) | Evidence | Gap |
|---|---|---|---|
| Stems: one file per track | DAW-D17b `planStems` mode `tracks` + `audio:render:start` stems batch (`AudioRenderJobs.addBatch`) | test/audioEncode.test.ts "stem batch", test/audioRender.test.ts "stem plan" | none |
| Stems: one file per folder/group bus, optional full mix | `planStems` mode `groups`, `includeMaster` | same | none |
| Stems sum to the mix within a declared tolerance | 1 LSB at 24-bit, real engine, sends + aux | test/native/audioStemsNative.test.ts "stems null test" | none |
| Protected stems stay encrypted | `.mmenc` only, decrypts to the plain stem | audioStemsNative "protected stems" | none |
| MIDI-driven stems | instrument score per stem | test/audioStems.test.ts | none |
| MIDI export: tempo map, signatures, track names, notes, controllers round-trip | DAW-D15 `writeSmf`/`parseSmf`, `projectToSmf`, `music:midi:export` | test/smf.test.ts "round trip keeps tempo map, signatures, names, notes and controllers"; test/smfProject.test.ts "tempo, names and CC survive a round trip" | none (ramps → steps, warned and tested) |
| MIDI export of a protected project | refused, nothing written (no encrypted .mid format) | test/midiFileIo.test.ts | intentional (security policy), not changed |
| **Batch variants / multi-format** | one render request = one file format; a mix in WAV + MP3 needed two separate exports (two stem folders for stems) | — | **MISSING → cp2** |
| Stems + MIDI + manifest as one exchange package | not here | — | belongs to MU-9 exchange (queue 4001g-R14-exchange / 4884-IX), out of scope |

Codex decision (scope): cp2 builds the missing multi-format batch inside the existing render queue (extends D17/D17b, no rewrite). The
exchange package (stems + .mid + manifest) stays with its own queued task.

Codex decision (Owns): the task's Owns globs (`stem*`, `midiExport*`) do not cover where the audited symbols live. Narrowed to the
audited symbols: `src/shared/audioRender.ts` (`RenderRequest.variants`, `validateRenderRequest`, `renderFormatKey`), `src/main/audioPlaybackIpc.ts`
(`stemJob`, `startStemRender`, new `startMixVariants`), `src/shared/exportGoals.ts` (`MixChoices.also`, `mixRenderRequest`, `mixSummary`,
`recognizeAudioGoal`), `RenderMixDialog.tsx` + one CSS rule, `docs/help/music/export-wav.md`; new `src/shared/stemVariants.ts`,
`test/stemVariants.test.ts`, `test/native/stemVariantsNative.test.ts`.
