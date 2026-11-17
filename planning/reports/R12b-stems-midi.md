# R12b-stems-midi — track stems + MIDI + multi-format batch (1.6.12)

Agent: claude-opus
Result: done

## Journey status
J1 (music: record, edit, mix, then export WAV/FLAC/MP3 and stems). The export stage is extended: one render now produces the mix or
the stems in up to 4 formats at once, as one job batch in the existing queue. No passing stage regressed. The full suite gave
5230 tests: 5222 pass, 0 fail, 8 skipped. The real-engine stems tests pass 3/3, and the harness check `r12b-stems-midi` gave passAll true.

## What and why
The audit (cp1) found that stems and MIDI export already met the DAW-F acceptance. The one missing item was "batch variants": a
mix in WAV + MP3, for example, needed two separate exports. cp2 adds this inside the existing render queue (it extends D17/D17b and
rewrites nothing):
- `RenderRequest.variants` (`src/shared/audioRender.ts`) lists up to 3 extra formats `{container, bitDepth, dither?, kbps?}`. The window
  sends it, so it is validated as untrusted input: known keys only, the same format rules as the main format, no repeat of the main format or of each other (`renderFormatKey`), and MP3 only at 48 kHz or lower.
- `src/shared/stemVariants.ts` (new, pure) holds the planning. `renderFormatRequests` makes one plain request per format; range, tags, rate and channels are
  shared, and `stems`/`variants` are not passed on. `formatSuffixes`/`mixVariantFiles` handle the names. `planStemVariants` covers every stem in every format. `formatLabel` makes the job titles.
- Main (`src/main/audioPlaybackIpc.ts`): `stemJob` is generalised to take a per-format request (its encoder now uses that request's
  container, depth, kbps and tags) and a title. `startStemRender` renders stems × formats. The new `startMixVariants` renders the mix × formats next to the
  save-dialog file. Both go through `AudioRenderJobs.addBatch`, so the existing batch rules apply: cancelling one cancels all, and a failure cancels
  the jobs still queued. The protected path is unchanged: every file is `.mmenc`, through the same `encryptedSink`.
- Dialog (`RenderMixDialog.tsx`, Advanced > Audio): new row **Also save as (up to 3)** with checkboxes for the other formats. At the cap,
  the unticked boxes are disabled. MP3 is disabled above 48 kHz, and picking such a rate drops an already-ticked MP3. MP3 quality and dither show whenever
  a ticked format needs them. The stems count counts every format. `exportGoals.ts`: `MixChoices.also`, `mixAlsoFormats`,
  `mixRenderRequest` (variants), `mixSummary` (lists every format) and `recognizeAudioGoal` (extra formats read as Custom).

### Codex decisions
- Scope: the package of stems + .mid + manifest belongs to MU-9 exchange (queued 4001g-R14-exchange / 4884-IX); it is not built here.
  MIDI export (D15) stays a separate command and is linked from help.
- Names: the main file keeps the name chosen in the save dialog. The extras get the same name with their own extension, plus ` (<format>)` only
  when two formats of the batch share an extension (`Song (16-bit).wav`, `Mix - 01 Drums (MP3 320 kbps).mp3`).
- Safety: an extra mix file that already exists is refused with a message and nothing is rendered. The user only confirmed an
  overwrite for the main file in the save dialog. Stems in a folder keep their old D17b behaviour.
- Shared controls: one dither box and one MP3 quality for every format, with no per-format controls. This keeps the dialog small.
- MP3 at a rate above 48 kHz: the option is disabled with the reason in its label, and the validator refuses it as well.
- Owns: the task's globs (`stem*`, `midiExport*`) did not cover the audited symbols. I narrowed Owns to those symbols (listed under cp1).
  `planning/queue` is in Must-not-touch, but CURRENT-RULES ("builders that queue UI follow-ups must also queue the review file"; Finishing)
  requires the UIREVIEW queue file. Only that one file was added.

## cp1 — audit of D17/D15 against the DAW-F stems/MIDI acceptance

Sources: `planning/roadmap/drafts/1.6.12/3608-F-stems-midi.md`, whose acceptance is "Stems sum within declared tolerance; MIDI tempo/controllers/
names round-trip". `source-acceptance.txt` line 237 lists "… mixdown, stems, track exports, MIDI export, and batch variants". Lines 140 and 155 cover a
music-only song, MIDI file or stems with no video.

| Requirement | Before this task | Evidence | Gap |
|---|---|---|---|
| Stems: one file per track | DAW-D17b `planStems` mode `tracks` + `audio:render:start` stems batch | test/audioEncode.test.ts "stem batch", test/audioRender.test.ts "stem plan" | none |
| Stems: one file per folder/group bus, optional full mix | `planStems` mode `groups`, `includeMaster` | same | none |
| Stems sum to the mix within a stated tolerance | 1 LSB at 24-bit, real engine, sends + aux | test/native/audioStemsNative.test.ts "stems null test" | none |
| Protected stems stay encrypted | `.mmenc` only; each decrypts to the plain stem | audioStemsNative "protected stems" | none |
| MIDI-driven stems | an instrument score per stem | test/audioStems.test.ts | none |
| MIDI export round trip: tempo map, signatures, track names, notes, controllers | DAW-D15 `writeSmf`/`parseSmf`, `projectToSmf`, `music:midi:export` | test/smf.test.ts "round trip keeps tempo map, signatures, names, notes and controllers"; test/smfProject.test.ts "tempo, names and CC survive a round trip" | none (tempo ramps are written as steps, with a warning; tested) |
| MIDI export of a protected project | refused, nothing written (there is no encrypted .mid format) | test/midiFileIo.test.ts | intentional (security policy), not changed |
| **Batch variants / several formats** | one request = one format | — | **MISSING → built in cp2** |
| Stems + MIDI + manifest as one exchange package | not here | — | MU-9 exchange (queued separately) |

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/stemVariants.test.ts`: 5/5. The first run failed on my own expectation (`Song.flac`
  vs `Song (24-bit).flac`: two FLACs share an extension, so both get the bracket as designed). I fixed the test and the rerun passed 5/5. The
  null test renders one batch of WAV 24 + FLAC 24 + FLAC 16 + WAV 16 through `AudioRenderJobs`. The FLAC files, decoded by FFmpeg, match the WAV PCM of the same depth byte for byte (`Buffer.compare === 0`).
- Real engine: `node --import ./test/ts-hooks.mjs --test test/native/stemVariantsNative.test.ts test/native/audioStemsNative.test.ts` passed 3/3.
  Output: `multi-format stems: 6 files in one batch; max |sum(FLAC stems) - WAV mix| = 1 LSB (24-bit), mix peak 3125050; hashes 8ff094824fd1ede 41bc25e595340881 a8ef506907aa5080 8ff094824fd1ede 41bc25e595340881 a8ef506907aa5080`
  (each FLAC has the same engine float hash as its WAV and decodes bit-exact). The old tests also passed: `stems null test: … = 1 LSB` and protected stems.
- Related tests: exportAudioFormats, srcRenderJob, exportGoals, exportVersions, exportNormalView, exportMusicRoute, audioEncode,
  audioStems, audioRender, pluginRenderReport, smf, smfProject and midiFileIo passed 77/77.
- `npm run docs:map:check` reported the map stale. I ran `npm run docs:map` (2272 files) and committed the result. `npm run lint:boundaries` shows only the warnings that were there before.
- Full `npm test`: 5230 tests: 5222 pass, 0 fail, 0 cancelled, 8 skipped.
- `npm run build`: ok.

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-stems-midi.mjs` gave **passAll true** on the first run:
options (7 formats, without the main one), ticked, cap (unticked boxes disabled at 3, enabled again after an untick), sharedControls (MP3
quality + dither shown), summary `WAV 24-bit + FLAC 16-bit + MP3 192 kb/s · whole song`, fits (the row's right edge is 1101 and the dialog's is 1101), themeShots,
noErrors, mixFiles `Song.flac|Song.mp3|Song.wav` (ffprobe: flac / mp3 / pcm_s24le, 48 kHz, 4.0/4.032/4.0 s), stemCount `4 files`,
stemFiles `Mix - 01 Lead.flac|Mix - 01 Lead.wav|Mix - 02 Bass.flac|Mix - 02 Bass.wav`, and jobsDone (7/7 done).
Shots I read myself: mirage, light, hc, hardware and stems-mirage. The text is readable, checked boxes use the accent, the row wraps inside the dialog, and the
Activity panel shows "Mix as WAV 24-bit / FLAC 16-bit / MP3 192 kbps" as separate finished jobs. Shots:
`planning/app/shots/r12b-stems-midi-also-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`, `r12b-stems-midi-stems-mirage-1366x768.png`.

Self-check (no board exists for this dialog's Advanced groups; compared against the other groups of the same dialog):
| element | expected | app | status |
|---|---|---|---|
| label | same `ui-label` style as Format | same | fixed/ok |
| checkboxes | shared `Checkbox` component, accent when checked | yes | ok |
| spacing | row gap like the other fields | column gap space-4, row gap space-2 | ok |
| width at 1366x768 | stays inside the dialog | right 1101 = dialog right 1101 (wraps if needed) | ok |
| HC / Light | readable, visible borders | yes | ok |

## Help
`docs/help/music/export-wav.md` has a new step 3 note and a new section "Several formats at once" (names, batch behaviour, MP3 limit, protected
`.mmenc`, a link to the MIDI export page), plus real shots `images/export-also-save-as.png` and `images/export-stems-formats.png`. The page also has a COVERAGE entry and a
UI-FEATURE-INVENTORY line. No codec or encoder change was made: the existing FLAC/MP3 encoders are used, so CODEC-LICENSING and notices are unchanged.

## Commits
- 83f597f57 cp1 audit
- c007be428 cp2 code + tests + MAP
- (this commit) help, COVERAGE, harness check + shots, report, UIREVIEW queue file

## Follow-ups
- `planning/queue/3711e1-UIREVIEW-R12b-stems-midi.md`: independent UI review (medium UI task).
- Package of stems + MIDI + manifest: already queued as 4001g-R14-exchange / 4884-IX (not created here).

## Deviations / deferred risks
- The extras of one batch re-render the mix once per format: N renders instead of one render encoded N ways. This is deterministic (same
  engine samples, tested) and reuses the queue unchanged. A single-render fan-out would need a new sink type and is not needed for correctness.
- Platforms: tested on Windows only. macOS/Linux are unverified (no platform-specific code was added).
