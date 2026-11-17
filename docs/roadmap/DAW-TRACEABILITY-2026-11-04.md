# DAW v2 addendum: traceability (2026-11-04)

## 1.6.12 activation — inventory → pack task Ids (R12a-contract-audit, 2026-11-14)

Authoritative expand pack: `planning/replan/proposed-tasks/1.6.12/00-INDEX.md`. Full gap table + do-not-redo SHAs: `planning/reports/R12a-contract-audit.md`. Historical PLAN file `3600-PLAN-1.6.12.md` is superseded by the R12a/R12b + R13/R14 split; Combined (CM/SE) rows route to **R13**, analysis/loops/transpose to **R14**.

| Inventory | Code status (tip audit) | Primary task Id(s) |
|---|---|---|
| PQ-8 | hygiene scripts exist; 1.6.12 refresh queued | R12a-PQ8-refresh |
| PQ-2 | backups + newer-refusal exist; Combined schema verify open | R12a-pq2-verify |
| PQ-4 | help exists; welcome/onboarding foundation open | R13-welcome, R14 help/tutorials |
| G-3 | licence matrix **done**; product VST3-only | R12a-G3-licence-matrix → R12a-G3-CLAP/AU/LV2 |
| G-4 (VCA/macros) | missing | R12b-G4-VCA-macros |
| EP-2 (modulators) | missing (automation ≠ EP-2) | R12b-EP2-modulation |
| Mastering meters (LUFS/TP) | engine **done** (MT1); live tap UI partial | DAW-GAP-MT1 (skip); R12b-meter-scopes-MT2, R12b-master-ui |
| MX-6 strip | partial insert chain; no unified de-esser/M/S panel | R12b-strip-core, R12b-strip-finish |
| MX-7 multiband | missing | R12b-multiband |
| MX-8 mix snapshots | missing (project snapshots ≠ mix versions) | R12b-snapshots |
| MX-9 loudness targets | sources + presets partial; mixer one-click open | R12b-targets-sources (done), R12b-targets-ui |
| MX-10 DME | missing | R12b-dme |
| MS-5 reference match | missing | R12b-reference-match |
| DAW-F / SH-4 Combined | Music Video UI + `decideAuthority` partial; ARCH-6 step 2 open | R13-combined-model / actions / transport / mix |
| ARCH-2/3/6 | foundations partial; step 2 Combined mix open | keep ARCH tests/docs; R13-combined-mix |
| CX-5 Send-to | missing | R13-send-to |
| ST-5 transpose | missing | R14-transpose |
| NF-6 analysis | missing | R14-analysis-NF6 |
| MU-4 / MU-9 | missing | R14-loop-*, R14-exchange |
| CM-1..8 | routed to R13 | R13-CM-wave1, R13-CM-wave2 |
| SE-2/4/8 | routed to R13 | R13-SE-SU-surface |

Do-not-redo evidence: MT1 `c20b1bd3b`…`834f67f31`; G-3 matrix `0988dd84`/`7e9645da`; MX-9 sources in `342f4c1a4`; MasteringPanel `9b0fa68d9`/`44df56a24`.

## Current release map (authoritative breadth-first milestones, 2026-11-06 04:20 PT)

Source: [RELEASE-MAP.md](RELEASE-MAP.md). Resolve old addendum versions by milestone; published versions stay fixed.

| Version | Milestone | Queue |
|---|---|---|
| 1.6.0-1.6.6 | Foundations ... recording/encrypted takes | published (1.6.6 on 2026-11-06) |
| 1.6.7 | MIDI recording + piano roll + built-in synth; crash diagnostics; versioned files + backups; dependency hygiene + budgets | 3410-3428 |
| 1.6.8 | Quantize/groove, chord pads, sampler, drum rack, sample browser, mixer strip basics, clip gain, pan law, tuner/metronome | 3430-3448 |
| 1.6.9 | Patterns/arrangement, MIDI files, freeze/bounce, song format + stems, i18n foundation, 3-platform CI, Send feedback, demo | 3450-3499 |
| 1.6.10 | Plugins: VST3 scan/hosting/state/editors, strip inserts/sends, Linux + macOS beta downloads | 3520-3559 |
| 1.6.11 | Plugins pro: PDC, automation, MIDI learn, MPE, time-stretch/pitch, comping, monitoring/cue mixes, Ableton Link, MIDI clock | 3560-3599 |
| 1.6.12 | Mastering + music+video (Combined), key/tempo detection, onboarding, channel strip, snapshots, loudness targets, DME stems, loops, stem exchange, reference matching, Send-to foundation, transpose | PLAN 3600 |
| (prototype) | GPU compositor feasibility (disabled; go/no-go before 1.6.16) | PLAN 3699y0 |
| (evaluation) | Shared text layout (TextSpec, golden tests; G-TEXT before 1.6.15) | PLAN 3899y0 |
| (prototype) | Capture & crash-safe recording (paths A/B/C, torture lab; G-CAPTURE before 1.6.17) | PLAN 4099y0 |
| (evaluation) | Document editing model + pagination/PDF (G-DOCS before 1.6.18) | PLAN 4199y0 |
| 1.6.13 | AI foundation (providers, model manager, upscaling, analysis cache, scene detection, local runtimes, smart search, search everything, performance modes, audio-to-MIDI, drum replacement, dictation, read-aloud, AI helpers, table read, grammar, translation) | PLAN 3700 |
| 1.6.14 | Shared colour model (+ lens correction, LUT export, RAW/HEIC) | PLAN 3800 |
| 1.6.15 | Shared effects and motion library (+ graph editor, brand kit, particles/3D titles, preset browser, auto-zoom) | PLAN 3900 |
| 1.6.16 | Shared layers, masks, compositing (+ adjustment layers, split-screen/PiP templates) | PLAN 4000 |
| 1.6.17 | Capture engine core (+ separate audio tracks, markers/save-last, profiles, quick trim, Mac/Linux parity, 4K60 budget) | PLAN 4100 |
| 1.6.18 | Documents core (+ script mode, timecode links, lyrics, speaking time, outline, versions, backlinks, tasks, chord track, PDF annotate/sign) | PLAN 4200 |
| 1.7.0 | Live Studio core (+ browser sources, per-source filters, virtual camera, privacy curtain, templates, blur, auto-framing) | PLAN 4300 |
| 1.7.1 | Live broadcasting (+ OBS import, setup wizard, adaptive bitrate, health, chat/alerts, markers, scheduled) | PLAN 4400 |
| 1.7.2 | Image Studio core (+ quick edit, culling/ratings, sync edits, metadata privacy, keymaps, large-image budget) | PLAN 4500 |
| 1.7.3 | Image for creators (retouch, masks, brushes, merges, thumbnail maker, social templates, filter set) | PLAN 4600 |
| 1.7.4 | Stabilization (no new features) | PLAN 4700 |
| 1.8.0 | Advanced timeline part 1 (+ speed ramps, shortcut editor, freeze/reverse) | PLAN 4800 |
| 1.8.1 | Advanced timeline part 2 + multicam | PLAN 4840 |
| 1.8.2 | Pro ingest, interchange and offline-to-online conforming (OTIO, FCPXML, EDL, AAF where licensed; verified offload; timecode/waveform sync; recorder matching; proxies; conform) | PLAN 4880 |
| 1.8.3 | Captions, text-based editing, podcast mode, take stacks (+ translation, script-to-rough-cut, burned-in subtitles, storyboard, script-to-caption, brainstorm) | PLAN 4920 |
| 1.8.4 | Linked variations (master + YouTube/vertical/lyric/teaser/clean versions with inheritance and overrides) | PLAN 4960 |
| 1.8.5 | Audio + Auto Montage (+ AI mix tools, audio quantize, creative audio effects, licence-gated AI music) | PLAN 5000 |
| 1.8.6 | Live Studio pro (+ live captions, auto switching, graphics panel, soundboard, Stream Deck, guests, instant replay) | PLAN 5040 |
| 1.8.7 | Music expansion (effects pack, clip launcher, synths, racks, MIDI FX, harmonizer, scoring to picture, tempo ramps, DAW import) | PLAN 5080 |
| 1.8.8 | Immersive audio (object authoring, 3D panner, binaural monitoring, ADM BWF, calibration; Dolby only if licensed) | PLAN 5120 |
| 1.8.9 | Audio post-production (ADR, Foley, SFX spotting, dialogue conforming, cue sheets, DME delivery) | PLAN 5160 |
| 1.8.10 | Advanced AI (+ continuity assistant, morph cut, dubbing, routing, project actions, songwriting helpers, practice mode, quick actions) | PLAN 5200 |
| 1.8.11 | Localization (language versions: titles, graphics, captions, dubbing, mixes, change tracking) | PLAN 5240 |
| 1.8.12 | Image design (typography, paths, styles, mockups, print, collage, vector, pixel art, animated, 16/32-bit HDR) | PLAN 5280 |
| 1.8.13 | Export and publishing (render queue, short-form, media QC, background/batch/network render, direct publishing, auto-chapters, metadata privacy) | PLAN 5320 |
| 1.8.14 | Extreme resolution (16K/32K offline; starts with a go/no-go) | PLAN 5360 |
| 1.8.15 | Stabilization 2 (no new features) | PLAN 5400 |
| 1.8.16 | Documents depth | PLAN 5440 |
| 1.8.17 | Capture depth | PLAN 5480 |
| 1.8.18 | Motion tracking + privacy redaction + unified subject model | PLAN 5520 |
| 1.8.19 | Connect: Explorer | PLAN 5560 |
| 1.8.20 | Connect: Chrome + watch folders (+ stock media, Chrome clipper) | PLAN 5600 |
| 1.8.21 | Project management + extensions (+ workflow builder, review/approval, rights, templates, OpenFX, shot lists, cloud backup, calendar) | PLAN 5640 |
| 1.8.22 | Live Studio integration (+ show control, production timeline, presentation/performance playback, post-stream package) | PLAN 5680 |
| 1.8.23 | Image live links + photo to motion | PLAN 5720 |
| 1.8.24 | Image AI + interop (generative fill, batch, PSD, AI culling, sky, content credentials) | PLAN 5760 |
| 1.9.0 | Final polish and full coverage audit (hardware panels, audio description) | PLAN 5900 |
| 1.9.1+ | Security review, licensing, signing, manual/website, repo backup, 1.0 | PLAN 6200 |


## Earlier maps and notes (superseded; retained for traceability)


## Current release map (owner-approved smaller releases, 2026-11-06 02:30)

Source: [RELEASE-MAP.md](RELEASE-MAP.md). It supersedes old numeric mappings and the initial oversized1.6.7 plan below; resolve addenda by milestone name. Current queue implements MIDI in1.6.7/1.6.8/1.6.9 and plugins in1.6.10/1.6.11. Later foundations shift by milestone, not by a blind numerical offset. Prior task tables remain historical; current queue filenames/releases take precedence.

+| Version | Milestone | Status |
|---|---|---|
| 1.6.0-1.6.5 | Foundations, player, essential editing, Music Studio foundation | published |
| 1.6.6 | Recording, audio editing, mixer base, encrypted takes | published 2026-11-06 |
| 1.6.7 | MIDI recording + piano roll + built-in synth; crash diagnostics; versioned files + rolling backups | tasks 3410-3428 |
| 1.6.8 | Quantize/groove, chord pads/scale lock/arp, sampler, drum rack, sample browser, mixer strip basics, clip gain, pan law, tuner/metronome | tasks 3430-3448 |
| 1.6.9 | Patterns/arrangement, MIDI files, freeze/bounce, song format + stems, i18n foundation, 3-platform CI, Send feedback, demo, music journey 1 | tasks 3450-3499 |
| 1.6.10 | Music Video timing + song mix/beat cuts (3500b/c), UI audit batch (3490a-h), small UX items (3505/3506/3508/3510/3511), accent/avatar (3511a), shortcut presets/help/notifications (3554b-d), Normal/Advanced export; lane B items | manager scope 2026-11-10 04:40 |
| 1.6.11 | Plugins pro: latency/CPU/PDC, automation, MIDI learn, MPE, time-stretch/pitch, vocal comping, monitoring/cue mixes/talkback. Also (moved from 1.6.10, manager 2026-11-10 04:40): VST3 scan/hosting/state/editors (3520-3550 remainders), strip inserts/sends/GR/phase/width (MX5a-c, 3551d plugin-reported GR; MX-5 mapping), Linux + macOS beta downloads (3553a, 3554) | tasks 3560-3599 + 3520-3559 remainders |
| (history, superseded by the two rows above) 1.6.10 | Plugins: VST3 scan/quarantine, hosting, state/missing recovery, editor windows, strip inserts/sends/GR/phase/width, Linux guard, Linux + macOS (beta) downloads | tasks 3520-3559 |
| 1.6.12 | Mastering + music+video (Combined), key/chord/tempo detection, onboarding foundation, channel strip/multiband/snapshots/loudness targets/DME stems, loop library, stem exchange | PLAN 3600 |
| (prototype) | GPU compositor feasibility (disabled; go/no-go before shared compositing) | PLAN 3650 |
| 1.6.13 | Documents workspace + chord track/arranger + notation view | PLAN 3700 |
| 1.6.14 | AI foundation (providers, model manager, upscaling, analysis cache, scene detection, local runtimes, smart search, audio-to-MIDI, drum replacement) | PLAN 3800 |
| 1.6.15 | Capture engine | PLAN 3900 |
| 1.6.16 | Shared colour model (+ lens correction, LUT export, RAW/HEIC) | PLAN 4000 |
| 1.6.17 | Shared effects and motion library (+ graph editor, brand kit, particles/3D titles) | PLAN 4100 |
| 1.6.18 | Shared layers, masks, compositing (+ adjustment layers) | PLAN 4200 |
| 1.6.19 | Stabilization (no new features) | PLAN 4300 |
| 1.6.20 | Advanced timeline part 1 (+ speed ramps, shortcut editor/keymaps) | PLAN 4400 |
| 1.6.21 | Advanced timeline part 2 + multicam | PLAN 4450 |
| 1.6.22 | Captions, text-based editing, podcast mode (+ translation, script-to-rough-cut) | PLAN 4500 |
| 1.6.23 | Audio + Auto Montage (+ AI mix tools, audio quantize, creative effects, licence-gated AI music) | PLAN 4600 |
| 1.6.24 | Advanced AI (+ morph cut, AI dubbing, AI routing, AI project actions) | PLAN 4700 |
| 1.6.25 | Motion tracking + privacy redaction | PLAN 4800 |
| 1.6.26 | Export, render queue, short-form toolkit, background/batch/network rendering | PLAN 4900 |
| 1.6.27 | Connect: Explorer | PLAN 5000 |
| 1.6.28 | Connect: Chrome + watch folders | PLAN 5050 |
| 1.6.29 | Project management, review, archive, extensions API, template packs, OpenFX, shot lists, cloud backup | PLAN 5100 |
| 1.6.30 | Final polish, hardware panels, audio description, full coverage audit | PLAN 5200 |
| 1.7.0-1.7.3 | Live Studio | PLAN 5300-5600 |
| 1.8.0-1.8.4 | Image Studio | PLAN 5700-6100 |
| 1.9.x | Commercial readiness, 1.0 | PLAN 6200 |

## Earlier plan and release maps (superseded 2026-11-06 02:30)

## 1.6.7 executable plan (2026-11-06)

Audit: current MIDI support is ARCH-2 visual-event data only; track types are reserved and editing remains audio-only. There is no production MIDI device, synth, sampler, piano-roll or pattern path to reuse. Existing native service, timing model, encrypted sources/store, operations, shared Library/Player and docking remain the foundations. Do not build a second audio engine.

The latest owner additions explicitly retain 1.6.7 MIDI/MX/MU/PQ, 1.6.8 plugins and 1.6.9 Combined, while Track B forbids introducing releases without approval. Codex decision: preserve these explicit assignments and split work into small dependency-ordered checkpoints rather than renumbering the approved suite map. This exceeds the earlier approximate ten-task planning threshold; no release gate is relaxed. Each task must split further if a safe 1-3h checkpoint requires it. Full journey acceptance stays at the final gate; a model/core checkpoint alone never completes a feature.

| Queue file | Id | Scope |
|---|---|---|
| `3410-DAW-D0-midi-event-model-and-operation-contracts.md` | DAW-D0 | MIDI event model and operation contracts |
| `3411-DAW-D1-midi-protocol-and-native-bounded-event-queue.md` | DAW-D1 | MIDI protocol and native bounded event queue |
| `3412-DAW-D2-midi-device-input-and-output.md` | DAW-D2 | MIDI device input and output |
| `3413-DAW-D3-midi-recording-overdub-and-punch.md` | DAW-D3 | Partial: conversion, encrypted journal, retained native drain, dormant capture and generation-checked replay; production authority/lifecycle, loop/locate and recovery UI remain gated in DAW-D3f. See spec/2026-11-06-midi-replay.md. |
| `3420-DAW-D4-piano-roll-notes-and-velocity.md` | DAW-D4 | Piano Roll notes and velocity |
| `3421-DAW-D5-controller-lanes-and-midi-event-list.md` | DAW-D5 | Controller lanes and MIDI event list |
| `3422-DAW-D6-quantize-humanize-swing-and-groove.md` | DAW-D6 | Quantize humanize swing and groove |
| `3423-DAW-D7-chord-pads-scale-lock-and-arpeggiator.md` | DAW-D7 | Chord pads scale lock and arpeggiator |
| `3430-DAW-D8-polyphonic-synth-scheduling-and-offline-parity.md` | DAW-D8 | Polyphonic synth scheduling and offline parity |
| `3431-DAW-D9-instrument-presets-and-track-integration.md` | DAW-D9 | Instrument presets and track integration |
| `3432-DAW-D10-sampler-audio-scheduling.md` | DAW-D10 | Sampler audio scheduling |
| `3433-DAW-D11-multisample-and-velocity-round-robin-mapping.md` | DAW-D11 | Multisample and velocity round-robin mapping |
| `3440-DAW-D12-drum-rack-step-editor-probability-and-ratchets.md` | DAW-D12 | Drum rack step editor probability and ratchets |
| `3441-DAW-D13-shared-sample-browser-and-slicing.md` | DAW-D13 | Shared sample browser and slicing |
| `3442-DAW-D14-patterns-and-midi-arrangement-regions.md` | DAW-D14 | Patterns and MIDI arrangement regions |
| `3450-DAW-D15-standard-midi-import-and-export.md` | DAW-D15 | Standard MIDI import and export |
| `3451-DAW-D16-freeze-commit-and-bounce-instruments.md` | DAW-D16 | Freeze commit and bounce instruments |
| `3452-DAW-D17-song-format-and-stem-export.md` | DAW-D17 | Song format and stem export |
| `3460-DAW-CARRY-1-protected-take-placement-and-input-compensation.md` | DAW-CARRY-1 | Protected take placement and input compensation |
| `3461-DAW-CARRY-2-routing-and-insert-production-graph.md` | DAW-CARRY-2 | Routing and insert production graph |
| `3462-DAW-CARRY-3-audio-clip-edit-controls-and-take-lanes.md` | DAW-CARRY-3 | Audio clip edit controls and take lanes |
| `3463-DAW-CARRY-4-derived-audio-production-actions.md` | DAW-CARRY-4 | Derived audio production actions |
| `3464-DAW-CARRY-5-detached-music-panels-and-layouts.md` | DAW-CARRY-5 | Detached music panels and layouts |
| `3470-MX-1-mixer-strip-basics.md` | MX-1 | Mixer strip basics |
| `3471-MX-3-clip-gain-envelope.md` | MX-3 | Clip gain envelope |
| `3472-MX-4-project-pan-law.md` | MX-4 | Project pan law |
| `3473-MU-7-tuner-and-advanced-metronome.md` | MU-7 | Tuner and advanced metronome |
| `3490-DAW-D18-complete-music-journey-and-hardening.md` | DAW-D18 | Complete music journey and hardening |
| `3480-PQ-1-local-crash-diagnostics.md` | PQ-1 | Local crash diagnostics |
| `3481-PQ-2-versioned-documents-atomic-migration-and-rolling-backups.md` | PQ-2 | Versioned documents atomic migration and rolling backups |
| `3482-PQ-3-i18n-foundation-and-touched-area-extraction.md` | PQ-3 | i18n foundation and touched-area extraction |
| `3483-PQ-5-free-three-platform-build-and-test-ci.md` | PQ-5 | Free three-platform build and test CI |
| `3484-PQ-6-local-send-feedback-bundle.md` | PQ-6 | Local Send feedback bundle |
| `3485-PQ-7-licence-clean-release-demo.md` | PQ-7 | Licence-clean release demo |
| `3496-REVIEW-1.6.7.md` | REVIEW-1.6.7 | Review every 1.6.7 commit and task against its copied authoritative acceptance,  |
| `3497-QA-1.6.7.md` | QA-1.6.7 | Run typecheck, full npm test, build, build:native, test:native and all new nativ |
| `3498-prep-1.6.7.md` | PREP-1.6.7 | Read latest QA-1.6.7 report. Proceed only Result done with no critical/high open |
| `3499-R-release-1.6.7.md` | R-1.6.7 | Latest QA must be Result done with no critical/high open and prep committed. Fro |

### 1.6.6 carry-over ledger

- C2b/C3/C11: production capture/recovery and copy-switch protection now verified; remaining protected take placement and measured input latency compensation belong to DAW-CARRY-1. Count-in/pre-roll is MU-7/D3 work. Do not repeat resolved 3390-3394 fixes.
- C4/C6: take/comp and clip-operation data exists, UI/render completion belongs to DAW-CARRY-3. Preserve negative-origin takes explicitly and validate crossfades.
- C7/C8/C13: core processors/routing data exists, production graph wiring and actual output parity belong to DAW-CARRY-2. Unsupported saved settings remain preserved and incomplete mix export refused until then.
- C12: derived-operation helpers exist; real-engine jobs and encrypted output ownership belong to DAW-CARRY-4 and D16.
- C10: working transport remains enabled; actual arrangement/mixer/piano-roll window bodies belong to DAW-CARRY-5. Plugin windows stay with 1.6.8.
- Physical multichannel, display/hardware matrix and platform backends remain unverified until real evidence; CI does not imply hardware testing.

Readiness check: MIDI is integer ticks converted through timebase.ts to scheduled sample offsets; ARCH-2 visual mappings consume the same event identity. Native queue bounds and overflow preserve recoverability; no renderer/audio callback coupling. Sampler/derived audio uses existing domain-scoped encrypted readers and private cache. Diagnostics must use content-free reports rather than unencrypted dumps for protected sessions unless encryption before persistence is proven. Existing FFmpeg video path and future tiled/32K extension points are unchanged. All addenda acceptance is copied into relevant queue files; PQ criteria augment the final gate. Section2C MIDI Clock/MTC, controller learn and MPE remain explicitly traced to E8/MU-2 in1.6.8; MIDI2/UMP and expanded synthesis stay planned pending verified capability, not silently completed here.

Source: `ADDENDUM-DAW-v2-2026-11-04.txt` (owner, 03:40 PT). This is the only DAW addendum the planner received; the "earlier DAW addendum" it mentions never arrived, so v2 is treated as complete. It is additive: every earlier roadmap item, inventory row and held task stays.

## Engineering decisions (documented, reversible)

1. **Project kinds are capabilities on one shared project container:** `kinds: video | music | video+music`. If the field is absent the project is video, so old files are unchanged.
   - Why: no duplicate assets, one encryption and save format, nondestructive promotion in both directions.
   - Music and video keep separate sub-documents with their own undo scopes.
2. **No fake DAW UI.** Until the engine ships (1.6.5), every music entry point sits behind the `musicStudio` flag (off). Extension points and internal design primitives are built in 1.6.2.
3. **Default startup for existing users stays "Restore last session".** Home shows when nothing is restored, and from File > Home.
4. **Brand: Montage Mirage, display strings only.** All identifiers, paths, updater feed, installer names, profile directories and crypto contexts are unchanged.
5. **The audio engine runs as a native out-of-process service with IPC.** The audio thread never depends on the renderer or the video Preview clock. The engine choice comes from an ADR in 1.6.5:
   - licence terms are read from the official sources at the time;
   - no copyleft that would bind the proprietary app;
   - a paid licence, if needed, is recorded and bought later (owner decision 9).
6. **Release placement.** The DAW goes right after the advanced player (1.6.4), as 1.6.5–1.6.9. It reuses the Library, Player, docking and Inspector work from 1.6.2–1.6.4. Everything later shifts by +5; the final release is now 1.6.25. No published version is affected.
7. **The old audio features stay in 1.6.20**, with every acceptance line unchanged: A1–A4 (envelopes, noise reduction, voice-over, crossfades/SFX), K7 (beat sync), K8 (auto-ducking) and ElevenLabs. They are built on the shared DAW services, not a second audio stack. K7's criteria are also used in 1.6.9 for cut-to-beat.

## Requirement → work item → release

| Addendum section | Work item(s) | Release |
|---|---|---|
| 0A Home, startup choices, startup preference, restore, privacy | SH1 (2035) | 1.6.2 |
| 0A/0C context-aware menus, toolbars, command palette, responsive navigation, universal places | SH2 (2037), UI2 (done) | 1.6.2 |
| 0B project kinds and lifecycle (model) | SH1 | 1.6.2 |
| 0B linking actions, live link / cached mix / frozen stem, clocks | DAW-F | 1.6.9 (clocks foundation in 1.6.5) |
| 0C workspace presets: Music / Video / Combined | SH2 (model; Video live), DAW-B (Music), DAW-F (Combined) | 1.6.2 / 1.6.5 / 1.6.9 |
| 0C Quick Music templates and guided flow | DAW-B/DAW-D planning tasks | 1.6.5–1.6.7 |
| 0C Library and Player as shared services; no surprise project creation | SH1, MP1, MP2, UI6 | 1.6.2 |
| 0C brand | BR1 (2167) | 1.6.2 |
| 0D journeys 2, 5 | 1.6.2 QA (2170) | 1.6.2 |
| 0D journey 1 | DAW-B partial, DAW-D complete | 1.6.5 / 1.6.7 |
| 0D journeys 3, 4, 6, 7 | DAW-F QA | 1.6.9 |
| 1.2 docking registry for DAW windows | UI13 (2160, appended) | 1.6.2 |
| 1.3 Inspector selection-kind registry | UI7a (2040, appended) | 1.6.2 |
| 1.6 track header, channel strip, meters, clip canvases, musical ruler | SH3 (2165), internal only | 1.6.2 |
| 2A projects and arrangement | DAW-B, DAW-C | 1.6.5–1.6.6 |
| 2B recording and devices | DAW-B (devices), DAW-C | 1.6.5–1.6.6 |
| 2C MIDI | DAW-D | 1.6.7 |
| 2D instruments and samples | DAW-D | 1.6.7 |
| 2E mixer, effects, automation | DAW-C (base), DAW-E (automation, PDC) | 1.6.6 / 1.6.8 |
| 2F plugin hosting | DAW-E | 1.6.8 |
| 2G precision and vocal editing | DAW-C (edits), DAW-E (stretch, pitch, comping) | 1.6.6 / 1.6.8 |
| 2H mixing, mastering, delivery | DAW-F | 1.6.9 |
| 3 music + video as one production | DAW-F | 1.6.9 |
| 4 architecture (engine ADR, IPC, real-time safety, cross-platform) | DAW-B | 1.6.5 |
| 5 commercial (Free/Pro matrix, licences, SBOM, optional packs) | Each DAW gate; LIC-* | 1.6.5–1.6.9 / 1.7.x |
| 6 workstreams A–G | A = 1.6.2; B–F = 1.6.5–1.6.9; G = every DAW gate + 1.6.25 | — |
| 7 acceptance gates | DAW QA gates; final coverage in PLAN-1.6.25 | — |

## 1.6.5 DAW foundation: task files (planned 2026-11-04)

Queue files in `planning/queue/` (planning/ is not versioned; this table is the permanent record). Status of each requirement is tracked in `docs/DAW-FEATURE-MATRIX.md` (created by 3210).

| Task file | Id | Covers (addendum section) |
|---|---|---|
| `3210-DAW-B0-engine-adr.md` | DAW-B0 | 4 engine evaluation, licences (JUCE, Tracktion, VST3/ASIO SDK, others), copyleft rule, paid-licence prerequisites (owner decision 9), 5 Free/Pro and SBOM/notices, 7 feature matrix, engine boundary and security rules |
| `3220-DAW-B1-audio-service-ipc.md` | DAW-B1 | 4 native out-of-process service, typed validated IPC, crash/restart, headless tests, packaging and cross-platform build plan; 0B video-only works without the engine |
| `3230-DAW-B2-devices-diagnostics.md` | DAW-B2 | 2B device setup and diagnostics (ASIO/WASAPI first; CoreAudio/ALSA/JACK/PipeWire planned, untested), disconnect recovery |
| `3240-DAW-B3-rt-command-queue-graph.md` | DAW-B3 | 4 real-time safe command queue, snapshots, underrun reporting, minimal graph, sample-accurate start, restart rebuild |
| `3250-DAW-B4-timebases-tempo-map.md` | DAW-B4 | 0B clocks; 2A tempo map, time signatures, anchoring modes; 3 transport/timebase contract (samples, bars/beats/ticks, frames/timecode, offsets); deterministic fixtures |
| `3260-DAW-B5-music-project-model.md` | DAW-B5 | 0B project model on SH1b, no asset duplication, undo scopes, autosave/recovery, migrations, unknown-data preservation |
| `3270-DAW-B6-new-music-project.md` | DAW-B6 | 0A/0C New Music Project, starter arrangement, device status, startup preference; journey 1 (start) |
| `3280-DAW-B7-audio-tracks-playback.md` | DAW-B7 | 2A audio clips, waveform cache, playback; 4/security protected media with no plaintext temp; journey 1 (play) |
| `3285-DAW-B8-offline-wav-render.md` | DAW-B8 | 2H offline render WAV (deterministic, equals real time); jobs; protected destinations; other formats planned for 1.6.9 |
| `3290-DAW-B9-music-studio-workspace.md` | DAW-B9 | 0C Music Studio preset, 1.2 docking, 1.3 Inspector kinds, 1.6 SH3 primitives in use; Arrangement, Transport, Mixer-lite; shortcut scope |
| `3295-DAW-B10-journey1-partial.md` | DAW-B10 | 0D journey 1 (create, play, render, reopen), failure drills, flag decision, video-only regression (journey 2) |
| `3297-QA-1.6.5.md` | QA gate | 7 criteria that apply; journeys 1, 2, 5, 6, 7 slices; release blockers; platform tested vs unverified |
| `3298-prep-1.6.5.md`, `3299-R-release-1.6.5.md` | prep, release | Version 1.6.5, automatic release after the gate |

Owner principle 03:50 PT (one project, many workspaces, no loss of work) is copied into the acceptance criteria of 3250, 3260, 3270, 3280, 3285, 3290 and 3295.

Not in 1.6.5 (stays `planned` in the matrix): recording, takes and comping, clip split/slip/stretch (1.6.6, DAW-C); MIDI and instruments (1.6.7); VST3 and plugin scanning (1.6.8); FLAC/MP3/stems, mastering, Combined music+video, journeys 3 and 4 (1.6.9). Size: 11 task files (two are small: the docs-only ADR and the journey test) plus 3 gates; if 3290 or 3295 return partial, move them to a follow-on release by renumbering only unpublished later PLAN files.

## Current suite-first release map (owner-approved 2026-11-06)

Source: [OWNER-REORDER-2026-11-06.txt](OWNER-REORDER-2026-11-06.txt). 1.6.6-1.6.9 and published versions do not change. All earlier acceptance criteria, tasks and requirements remain; original version references map through the owner decision. Final coverage in historical paragraphs means 1.6.27. New-feature/PQ release assignments are in feature-inventory.csv. 1.6.9 and 1.6.18 explicitly gate atomic backed-up project migration and newer-format refusal.

| Release | Content |
|---|---|
| 1.6.10 | Documents workspace and shared scripts/lyrics/text. |
| 1.6.11 | Shared AI providers/model manager, enhancement foundation, analysis cache, scene/shot detection (NF-3), local runtimes. |
| 1.6.12 | Capture engine, screenshots/crop/frame extraction and region recording; shared with Library and Live. |
| 1.6.13 | Shared colour, LUTs, scopes and HDR/wide gamut for Video, Image and Live. |
| 1.6.14 | Shared effects/motion library for all studios. |
| 1.6.15 | Shared layers, masks and compositing; GPU prototype decision first; offline/cached paths permitted. |
| 1.6.16 | Stabilization only: bugs, performance, docs and test gaps across foundations; no new features. |
| 1.6.17 | Advanced timeline part 1: ripple/roll/slip/slide, J/L, tracks, shortcuts and history; rational frame timing. |
| 1.6.18 | Advanced timeline part 2: compound clips, multiple timelines and multicam; project migration gate. |
| 1.6.19 | Captions/text/templates, text-based editing (NF-2), podcast/interview mode (NF-8). |
| 1.6.20 | Audio/ElevenLabs, authoritative mix migration, Auto Montage (NF-1) and spectral repair (NF-7). |
| 1.6.21 | Advanced AI enhancement, interpolation/restoration, voice isolation, smart reframe and AI project operations/routing. |
| 1.6.22 | Motion tracking (NF-4) and local reviewed privacy redaction (NF-5). |
| 1.6.23 | Export, persistent render queue and batch formats (NF-9), extended/8K/10-bit delivery. |
| 1.6.24 | Connect Explorer integration. |
| 1.6.25 | Connect Chrome/native messaging, watch folders and Browser capture. |
| 1.6.26 | Project management, local review (NF-10), extensions (NF-11), collect/archive (NF-12). |
| 1.6.27 | Final polish, full held-task/feature audit, i18n/help completion and three-platform/hardware matrix. |
| 1.7.x | Live Studio, including NF-13 screen/webcam recording and teleprompter in 1.7.0. |
| 1.8.x | Image Studio, reusing finished shared foundations. |
| 1.9.x | Commercial readiness, licensing/signing and platform beta decisions; purchases require owner. |

## Release map after the DAW addendum (superseded 2026-11-06)

| Release | Content |
|---|---|
| 1.6.1 | In release (GitHub outage retries) |
| 1.6.2 | UI cleanup, basic player, Home/project types, context navigation, music primitives (internal), brand |
| 1.6.3 | Essential editing |
| 1.6.4 | Advanced player |
| 1.6.5 | DAW foundation |
| 1.6.6 | DAW recording, audio editing, mixer |
| 1.6.7 | DAW MIDI and instruments |
| 1.6.8 | DAW plugins and precision editing |
| 1.6.9 | DAW mastering and music + video |
| 1.6.10 | Documents |
| 1.6.11 | Live capture |
| 1.6.12 | AI Enhance foundation (+ local AI if low risk) |
| 1.6.13 | AI Enhance advanced |
| 1.6.14 | Connect: Explorer |
| 1.6.15 | Connect: Chrome |
| 1.6.16 | Local AI, or advanced timeline part 1 |
| 1.6.17 | Advanced timeline |
| 1.6.18 | Colour |
| 1.6.19 | Motion and Effects Library |
| 1.6.20 | Audio and ElevenLabs (on the DAW services) |
| 1.6.21 | Captions and templates |
| 1.6.22 | Compositing |
| 1.6.23 | Export and delivery |
| 1.6.24 | Project management |
| 1.6.25 | Performance, accessibility and final coverage of every inventory row, held task and addendum line |

Licensing and commercial work stays in 1.7.x.

## Owner addendum 03:50 PT: one project, multiple workspaces
`ADDENDUM-WORKSPACES-2026-11-04.txt`. This supersedes decision 1 above: there is no rigid kind. Any `kinds` field is derived from content and never blocks a workflow.

| Point | Work item |
|---|---|
| 1, 2, 6 | SH2 (2037) switcher and per-workspace layouts; UI13 (2160) layouts with detached windows and monitors |
| 3, 4, 5, 7, 11, 12 | SH1b (2036) model, derived kind, empty states, save/undo/autosave, migrations |
| 8 | DAW 1.6.5 (timebases) and 1.6.9 (Combined sync) |
| 9 | SH1 / SH1b no-project mode |
| 10 | SH1b lifecycle spec (`docs/spec/2026-11-04-workspace-lifecycle.md`); recording parts in DAW 1.6.6 / 1.6.9 |
| 13 | All of the above, built on SH1 rather than rebuilt; QA checks in 2170 |

## 1.6.6 DAW recording, audio editing, mixer: task files (planned 2026-11-04)

Queue files in `planning/queue/` (planning/ is not versioned; this table is the permanent record). Release size: 10 build tasks, at the limit, so no split and no renumbering. Gates: QA, prep, release.

| Task file | Id | Covers (addendum section) |
|---|---|---|
| `3310-DAW-C1-channel-layout-routing-model.md` | DAW-C1 (haiku) | Immersive and scale addenda: channel-layout registry, routing matrix, limits register; 2A tracks/buses/clips layouts |
| `3320-DAW-C2-record-arm-inputs-monitoring.md` | DAW-C2 (sonnet) | 2B multichannel inputs, record-arm, monitoring, input metering, latency indicators; 7 multi-input recording while UI busy |
| `3330-DAW-C3-punch-loop-recording.md` | DAW-C3 (sonnet) | 2B punch-in/out, loop recording, overdub, sample-accurate punch boundaries |
| `3340-DAW-C4-takes-comping-model.md` | DAW-C4 (haiku) | 2B takes, playlists, comping, automatic take lanes, auto-crossfades (data and logic) |
| `3345-DAW-C5-recording-crash-recovery.md` | DAW-C5 (sonnet) | 2B recovery of incomplete recordings; 4/7 no leaked plaintext temp media; release blocker: recording loss |
| `3350-DAW-C6-clip-edit-ops.md` | DAW-C6 (haiku) | 2A clip drag/trim/split/slip/fade/gain/reverse/duplicate/consolidate/bounce with undo; 2G nondestructive default (stretch and pitch stay in DAW-E 1.6.8) |
| `3360-DAW-C7-tracks-routing-markers.md` | DAW-C7 (haiku) | 2E tracks, folders, groups, aux/returns, pre/post sends, master; 2A markers, memory locations, loop and punch ranges (sidechain, VCA, macros stay planned) |
| `3370-DAW-C8-builtin-processing.md` | DAW-C8 (sonnet) | 2E built-in EQ, high/low pass, compressor, limiter, gate, reverb, delay; inserts, bypass, dry/wet, undoable params, PDC-ready latency report |
| `3380-DAW-C9-waveform-cache-lock.md` | DAW-C9 (sonnet) | 2A/4/7 waveform cache; protected destinations encrypted; profile lock, logout and device disconnect behaviour defined and tested; owner principle (no loss on workspace switch) |
| `3385-DAW-C10-detached-music-windows.md` | DAW-C10 (sonnet) | 0C/1.2 detached transport, arrangement and mixer; narrow view-window IPC allowlist; senior-engineer design review first; journey 6 slice |
| `3388-REVIEW-1.6.6-haiku-tasks.md` | REVIEW-1.6.6 (sonnet) | Sonnet review of the haiku tasks (C1, C4, C6, C7) before QA |
| `3397-QA-1.6.6.md` | QA-1.6.6 (sonnet) | Section 7 criteria that apply; journeys 2, 5, 6, 7 slices; release blockers; platform tested vs unverified |
| `3398-prep-1.6.6.md` | PREP-1.6.6 | Version 1.6.6, HANDOFF/CHECKLIST, one full check run |
| `3399-R-release-1.6.6.md` | R-1.6.6 | Version 1.6.6, automatic release after the gate |

Owner principle 03:50 PT (one project, many workspaces, no loss of work) is copied into the acceptance criteria of 3320, 3380 and 3385. Architecture addendum: recording latency and monitoring use the ARCH-1 protocol v2 latency reports (3320, 3330); analysis tracks and shared automation are ARCH-2 (not in this release). Channel-layout model is APPROVED for 1.6.6 in the readiness document.

Not in 1.6.6 (stays `planned` in the matrix): stretch, pitch, ripple editing, sidechain, VCA, macros, de-esser, noise reduction, de-click and transient tools (DAW-E 1.6.8 or later); MIDI and instruments (1.6.7); VST3 and scanning (1.6.8); FLAC/MP3/stems, mastering, Combined music+video (1.6.9).

Dependencies noted at planning time: `docs/spec/2026-11-04-workspace-lifecycle.md` (SH1b) and `docs/spec/2026-11-04-timing-model.md` were not present when this was written (only `2026-11-04-rendering-architecture.md` exists); 3320, 3330 and 3380 must check for them and stop if absent.

## 1.6.8 DAW plugins and precision editing: task files (planned 2026-11-05)

Queue files in `planning/queue/` (planning/ is not versioned; this table is the permanent record). Release size: 10 build tasks (at the limit, as for 1.6.6), so no split and no renumbering; 3530 may split at execution time. Process-boundary decision (separate plugin-host process) is recorded in `planning/roadmap/ARCHITECTURE-READINESS.md` and is made by 3510 in the design doc.

| Task file | Id | Covers (addendum section) |
|---|---|---|
| `3510-DAW-E1-plugin-host-design.md` | DAW-E1 (sonnet) | 2F evaluation and staging (VST3 first; AU, CLAP, LV2 staged, honest labels); plugin-host process design; 4 untrusted-plugin rules; IMM-PLUG rules; senior-engineer review of design |
| `3520-DAW-E2-vst3-scan-cache-quarantine.md` | DAW-E2 (sonnet) | 2F background scan process, persistent cache, quarantine/blacklist, plugin management; 7 survive scan failure |
| `3530-DAW-E3-vst3-hosting-bus-negotiation.md` | DAW-E3 (sonnet) | 2F VST3 instrument/effect hosting; IMM-PLUG bus negotiation (never drop channels); SCALE multichannel plugin I/O; crash isolation |
| `3540-DAW-E4-plugin-state-missing-recovery.md` | DAW-E4 (sonnet) | 2F state save/restore, missing-plugin recovery, relinking, version portability; 4 protected state encrypted |
| `3550-DAW-E5-plugin-editor-windows.md` | DAW-E5 (sonnet) | 2F plugin editors in detachable windows (UI13 framework); 0D journey 6 slice |
| `3560-DAW-E6-plugin-latency-cpu-pdc.md` | DAW-E6 (sonnet) | 2F/2E PDC, CPU/memory/latency reporting, measured capacity (SCALE); ARCH-1 latency fields |
| `3570-DAW-E7-automation-plugin-params.md` | DAW-E7 (sonnet) | 2E automation read/write/touch/latch/trim, breakpoint/curve editing, plugin parameter automation; ARCH-2 model |
| `3575-DAW-E8-midi-learn-control-surface.md` | DAW-E8 (haiku) | 2C MIDI learn, transport controllers, control surface basics; MIDI Clock/MTC not in 1.6.8 |
| `3580-DAW-E9-time-stretch-pitch.md` | DAW-E9 (sonnet) | 2G time stretch and pitch with quality modes; beat warp basic; licence check first |
| `3585-DAW-E10-vocal-comping-pitch-basics.md` | DAW-E10 (sonnet) | 2G vocal comping UI, basic pitch correction, recording-artist template |
| `3588-REVIEW-1.6.8-haiku-tasks.md` | REVIEW-1.6.8 (sonnet) | Sonnet review of haiku tasks (E8) before QA |
| `3597-QA-1.6.8.md` | QA-1.6.8 (sonnet) | Section 7 criteria that apply; journeys 2, 6 slice, 7; release blockers; platform tested vs unverified |
| `3598-prep-1.6.8.md`, `3599-R-release-1.6.8.md` | prep, release | Version 1.6.8, HANDOFF/CHECKLIST, one full check run, automatic release after the gate |

Owner principle 03:50 PT (one project, many workspaces, no loss of work) applies to 3530, 3550 and 3560: switching workspaces never stops a plugin or an export.

Not in 1.6.8 (stays `planned` in the matrix): MIDI Clock/MTC sync, de-esser, noise reduction, de-click and transient tools, harmonies, dialogue cleanup, breath/silence detection, note-level vocal editing, formant-preserving correction outside DAW-E9 high mode (planned, 1.6.25 final coverage or later); AU, CLAP and LV2 hosting (staged, not shipped); surround panner and multichannel export (1.6.9); FLAC/MP3/stems, mastering, Combined music+video (1.6.9).

Dependencies noted at planning time: 3530 needs the 1.6.7 MIDI path (DAW-D tasks, not yet written when this was planned) and the 1.6.6 build; 3585 needs 3580. Licence check for the time-stretch library (3580) is a prerequisite for that task, not a planning decision.

## 1.6.11 task status (REVIEW-1.6.11, 2026-11-12)

The 1.6.8 table above was planned before the release split; DAW-E6 to DAW-E10 now ship in 1.6.11 (line 14). Current status per 1.6.11 theme, from git log and the queue on 2026-11-12:

| Theme (addendum) | Task(s) | Status |
|---|---|---|
| PDC, plugin CPU/latency (2F/2E) | DAW-E6, E6b, E6c, 35651a | done |
| Automation incl. plugin params (2E) | DAW-E7, E7b, E7c, E7d, 3570c1a | done |
| MIDI learn, transport controllers (2C, ADDENDUM-DAW-v2 L94) | DAW-E8 (3575, haiku: pure table), DAW-E8b (3575b) | partial: storage, pump, dispatch, learn dialog, help done; in-app shot + build + UIREVIEW open; Record, send-level and plugin-parameter targets deferred (DEFERRED-FEATURES 2026-11-12); review fixes 3575c |
| Control surfaces MCU/HUI (G-1) | DAW-G1 | partial: protocol + mapper only, remainder in queue-hold (not wired) |
| MIDI Clock / MTC sync (L94) | ST6 (core), 3587ba (wiring), 3587c (LTC) | partial: pure core tested, not connected to a port or shown in the app |
| Ableton Link | ST4 | interface + simulated model only; Link SDK is GPLv2+, needs owner licensing decision (not linked) |
| MPE (MU-2) | MU2-mpe-support | partial: model, RPN-6 config, display lanes; passing MPE to instruments/VST3 in queue-hold |
| Time-stretch / pitch (2G) | DAW-E9, E9b | done |
| Vocal comping / pitch basics (2G) | DAW-E10, FIX-DAW-E10-review | done (low polish 35851c in hold) |
| Monitoring, cue mixes, talkback (MX-2) | MX2 cp1, 3586b | partial: RT-safe core only; engine wiring + UI queued |
| Multi-output instruments (G-2) | DAW-G2 | done |
