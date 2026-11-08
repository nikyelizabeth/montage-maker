# Music expansion 1.8.7 - DRAFT overview

Agent: Codex
Status: draft complete; NOT activated, implemented, reviewed or release-approved.
Journey status: J1 composition/performance/mix/scoring and reopen are the focus; J3 vocal processing and J4 scoring also benefit. No journey or benchmark was run for this planning task. Product pass status is unchanged.

## Scope, authority and activation
This Lane B task owns only this draft directory; required report/task STATE/log are administrative exceptions explicitly named by the task. No tracked file, queue, release map, source, native code or tests changed. Planning files are ignored; no commit is appropriate or fabricated. Stay on lane-b. The stale task footer saying moved to develop contradicts the current Lane B assignment; current prompt + CURRENT-RULES lane restriction win.
The task explicitly requests draft numbering starting 508001. These 508001..508064 identifiers are DRAFT ordering, not live queue slots. The activating Lane A planner must map them to the authoritative PLAN range (5082..5110, gates 5113/5115/5116/5117 and approved split prefixes) without collisions. Never promote these files automatically. Gate Version fields are explicit placeholders, not runnable release instructions.
Resolve all versions by milestone through the current RELEASE-MAP at activation. The licensing decision approves a separate earlier 1.6.12 three-way split with later version shifts; that shift is not yet reflected in this checkout's map. Do not apply it piecemeal here. Published versions never move; reconcile every unpublished PLAN/traceability/inventory together at activation.

## Proposed split (no release-map mutation authorized here)
64 bounded tasks including hygiene, review/QA/prep/release and conditional scheduling exceed a single release. Propose four user-visible slices in this order; these are working labels, not new approved version numbers. Retain the first Music expansion version and shift later unpublished releases consistently only when the authorized planner activates the split. No roadmap feature disappears.
- A: Creative effects and racks/MIDI transformations: compose, layer and mix using new effects.
- B: Instruments and session performance: play new synths, record clips and capture an editable arrangement.
- C: Vocal production and scoring: process vocals, follow smooth tempo curves, score to hit points and repurpose source audio.
- D: DAW interchange plus conditional adaptive scheduling: preserve partial import reports; scheduling only if prototype evidence qualifies.
Each has dependency hygiene first and its own full gates. The 1-3h estimates are checkpoint bounds, not proof that every feature fits one session; re-split granular synthesis, launcher recording, harmonizer or scheduling at audit if measured scope requires it. No giant implementation checkpoint may bypass review. Because some slices still exceed the 6-8 feature target, activation may further divide effects versus racks and instruments versus launcher, keeping complete useful workflows and independent gates. Do not allocate a fifth version silently in this Lane B draft.

## Evidence audit (source inspection, not runtime verification)
Baseline HEAD: 05e39eb; branch lane-b; entry git status clean; git log develop..lane-b --oneline produced no commits. No existing 1.8.7 draft directory was present.
- native/audio-service/src/Dsp.h: FxType already contains Delay=7 and Reverb=8, shared heavy-buffer pool (8); delay/reverb implementations and chain dry latency/bypass handling exist. MS-1 extends their missing sync/ping-pong behavior; does not replace existing EQ/dynamics/reverb/delay. Other effects require audit at activation against intervening Audio + Auto Montage.
- src/shared/music/timebase.ts: TempoEvent.ramp and analytic log integration already implement linear BPM-over-ticks ramps; round-trip tolerance documented +/-1 sample. MS-11 targets editor/scheduling/audio-follow gaps, never a second tempo integrator.
- src/shared/music/instrumentPresets.ts: stable builtin.init/keys/pad/bass numeric synth presets; unknown ids preserved. PolySynth.h/SourceHost.h and instrumentScore.ts are integration points. These names do not prove EP/organ/strings or new synth engines exist.
- src/shared/music/model.ts: existing versioned music section, MIDI/instrument/drum track types, graph references, instrument presets and validation; reuse commands and unknown data handling.
- rg over src/native/tests/CHECKLIST for wavetable/granular/harmonizer/vocoder/arpeggiator/note echo/bitcrusher found no feature implementation hits. A generic launcher match is profile/Media Player launching, not session view. Absence from that search is provisional, not proof against future earlier-layer work. Existing arpeggiator/sampler/chord track are prerequisites to verify, not assumed finished.
- docs/CHECKLIST.md still shows MIDI recording/routing/instruments release QA incomplete. Existing draft-1.6.12 files describe future Combined/mastering/Send-to layers; draft is not completion evidence. Feature task audit must verify earlier release reports before relying on them.
- planning/reports/PROTO-adaptive-audio-scheduling.md: Test-Path False. AE-2 is deferred at this baseline; preserve the interface/current scheduler. Conditional GO tasks cannot be run on missing evidence.
- docs/DEBT.md D-007 identifies music model/protocol validation complexity, D-005 requires path-specific protected access evidence. Bounded debt tasks at each slice recheck current register rather than refactor speculative areas. docs/FLAGS.md retains musicStudio and all recovery readers; no retirement inferred.

## Readiness check / constraints and extension points
Compatible extension of existing specialized native audio + current video pipeline, canonical sample/tick/frame timing, existing graph, source host, PDC and operation contracts. Product logic remains pure shared TS; platform services/asset resolvers isolate desktop capabilities. No renderer, store, scheduler engine or project format replacement is authorized.
I04 applies only to reusing approved colour transforms in the scoring video preview, not building a parallel colour pipeline. T03 cross-studio/update/restore/soak work is explicit per slice. G-DATA/G-MIGRATE/G-MEDIA/G-GPU, G-CAPTURE/G-TEXT/G-DOCS still govern any affected production adoption; generic roadmap approval is not a gate pass. New constraints/extension-point notes are staged here because shared ARCHITECTURE-READINESS is outside Owns; activation must transfer relevant notes there.
Extension points: bounded rack voice layers on SourceHost, seeded MIDI/grain processing with durable outputs+recipes, session launch events on the same timebase, brokered import IR and existing Send-to resolvers. New IPC/process/security architecture needs a written design and applicable independent review before implementation. No process is scheduled merely to increase performance.

## Licensing and deferral register staged for activation
All MS rows retain MX RT/bypass/PDC/automation, clean presets/samples, protected encryption, PQ and source-preserving/undo requirements. AI songwriting remains Advanced AI, not this release: editable MIDI only, licensed model, preview/undo if later implemented.
- AE-2: reason missing prototype report; unblock measured GO/design and timing/dropout soak benefit; owner decision only if design adds a new process/engine or changes security/gates. Existing compatible scheduling may proceed after GO under existing roadmap authorization. AE2-decision writes the central DEFERRED-FEATURES row at activation (outside Lane B ownership now). Conditional implementation files then record deferred with no code if no GO; downstream gates accept only explicit non-shipped deferral evidence, not a fake implementation pass.
- Synth tables, presets, samples/IRs, pitch/formant backends and DAW format libraries: licence-sensitive candidates, not confirmed incompatibilities. Verify exact versions and terms before selection; own generated data or compliant proven components preferred. Preserve backend slot if GPL/commercial option needs an owner agreement. No purchase/legal conclusion.
- SW-5 parses documented/open mappings only, never claims proprietary full fidelity; .als gzip/XML import does not copy Ableton code or execute plugins. XML/gzip/path hardening is a sonnet security task. FL/Logic use stems+MIDI, original sources unchanged.
- No Ableton Link GPL code, Rubber Band GPL backend, libobs or other prohibited component enters product by implication. Codec defaults and FFmpeg build are unchanged by this draft.

## Source-line preservation and routing
source-acceptance.txt stores full text of all 24 selected source documents; current milestone names/explicit overrides supersede historical release numbers. Every applicable requirement line is binding in every task through its shared acceptance section. Whole-suite requirements remain with their existing milestones; MS-4/MS-10 are future Advanced AI; immersive authoring remains Immersive audio. No legacy K/E/A queue task is replaced by this new MS/SW planning scope; any newly discovered overlapping original task must be copied verbatim/preservation-noted at activation before consolidation.
Feature coverage below maps every item in PLAN-1.8.7 reconciliation inventory; cross-cutting source routing follows. task-index.json is a machine-readable task list, not evidence of product completion.

| Requirement | Draft tasks | Done-when evidence |
|---|---|---|
| MS-1 | delay-reverb; chorus-flanger; phaser-autofilter; transient-imager-lofi; fx-rack-ui | Impulse/modulation/quantization fixtures; full pack reachable, automation/bypass/latency and render parity |
| MS-2 | launcher-model/schedule/record/arrangement/ui | Grid/scenes, quantized launch, follow, recorded slots and editable capture; crash restore and deterministic export |
| MS-3 | wavetable; fm; granular; ep-organ-strings; instrument-browser | All 3 synths plus EP/organ/strings, licensed sources, pitch/voice/extreme/reference fixtures and reopen |
| MS-6 | racks-model/runtime; fx-rack-ui | Layers, key/velocity boundary zones, macros, capped voices and persisted undo |
| MS-7 | midi-fx; fx-rack-ui | Note echo/chord/randomizer/velocity/note-length plus existing arpeggiator, exact seeded MIDI fixtures |
| MS-8 | doubler; harmonizer; vocoder; vocal-ui | In-key chord/scale, carrier routing, latency, measured pitch/band fixtures and parity |
| MS-9 | scoring-hitpoints/display | Cut/marker hit points, downbeat suggestions, timecode/feet+frames and sync overview on Combined |
| MS-11 | tempo-ramps | Smooth curves, audio/MIDI following, canonical ramp tolerance, absolute video anchor stability |
| MS-12 | granular; sound-design-sendto | Video/capture/stream recording to sampler/granular via Library, metadata and protected derivative safety |
| SW-5 | daw-parse/apply/ui | Partial .als tracks/MIDI/audio placement/tempo/markers, other documented formats verified, FL/Logic stems+MIDI, exhaustive import report |
| AE-2 | AE2-decision/classify/preprocess | Explicit deferral at baseline; GO-only instant RT switches/user override and sample-accurate PDC/soak |
| I04 / T03 | scoring-display / T03-A/B/C/D | Approved transform reuse only; cross-studio restore, rollback, journey and soak evidence |

## Cross-cutting routing
DAW/workspaces/decisions/directive: all feature tasks and T03/QA (music-first, lazy video-only, Combined lossless switching and legacy compatibility). Music-plus/audio-mixer: all DSP and instruments, state/preset UI and QA (no RT allocations, latency, bypass, automation, clean presets). Hardware adaptive: bounded voices/buffers, CPU-tier overload/freeze options, no idle audio for video-only; T03 and budgets measure actual hardware. Suite-wide/SP: shared markers/assets/operations/derived outputs; SW-5 explicit import tasks; other SW items remain their existing milestones.
PQ/platform/release hygiene: PQ8 per slice, help-demo per slice, T03 and QA (versioned backups/refusal, no telemetry, redaction, keyring refusal, CI/smoke/artifacts). Maintainability: debt-A/B/D plus debt review in every audit, support/advisory audit and conditional major upgrade follow-up in PQ8; health ratchet and FLAKY enforcement in QA. UX: every UI plus help-demo and QA consistency/pseudo-locale/DPI/accessibility. Help/codecs: every visible feature ships page/screenshots; help-demo audits COVERAGE/tutorials/offline F1; codec changes carry licensing/notices in-task.
WJ/QB: each task names J1/J3/J4; T03/QA runs previous/new possible stages, real reference evidence/versions or honest partial status, no invented scores or reference installations. RH: untrusted import/plugin checks in feature tasks; every QA rolling/pre-migration restore and fixed-seed crash drills; no E2E claim for decryptable cloud processing, no cloud feature scheduled. Suite-first/breadth-first/cadence: milestone mapping and proposed split only, no active queue rewrite or published renumber.

## Execution inventory

### Slice A (17 tasks)

| File | Id | Model |
|---|---|---|
| [508001-PQ8-A.md](508001-PQ8-A.md) | M87-PQ8-A | sonnet |
| [508002-contract-audit.md](508002-contract-audit.md) | M87-contract-audit | haiku |
| [508003-delay-reverb.md](508003-delay-reverb.md) | M87-delay-reverb | sonnet |
| [508004-chorus-flanger.md](508004-chorus-flanger.md) | M87-chorus-flanger | sonnet |
| [508005-phaser-autofilter.md](508005-phaser-autofilter.md) | M87-phaser-autofilter | sonnet |
| [508006-transient-imager-lofi.md](508006-transient-imager-lofi.md) | M87-transient-imager-lofi | sonnet |
| [508007-racks-model.md](508007-racks-model.md) | M87-racks-model | sonnet |
| [508008-racks-runtime.md](508008-racks-runtime.md) | M87-racks-runtime | sonnet |
| [508009-midi-fx.md](508009-midi-fx.md) | M87-midi-fx | sonnet |
| [508010-fx-rack-ui.md](508010-fx-rack-ui.md) | M87-fx-rack-ui | haiku |
| [508011-debt-A.md](508011-debt-A.md) | M87-debt-A | haiku |
| [508012-help-demo-A.md](508012-help-demo-A.md) | M87-help-demo-A | haiku |
| [508013-T03-A.md](508013-T03-A.md) | M87-T03-A | sonnet |
| [508014-REVIEW-A.md](508014-REVIEW-A.md) | M87-REVIEW-A | sonnet |
| [508015-QA-A.md](508015-QA-A.md) | M87-QA-A | sonnet |
| [508016-prep-A.md](508016-prep-A.md) | M87-prep-A | sonnet |
| [508017-R-release-A.md](508017-R-release-A.md) | M87-R-release-A | sonnet |

### Slice B (18 tasks)

| File | Id | Model |
|---|---|---|
| [508018-PQ8-B.md](508018-PQ8-B.md) | M87-PQ8-B | sonnet |
| [508019-wavetable.md](508019-wavetable.md) | M87-wavetable | sonnet |
| [508020-fm.md](508020-fm.md) | M87-fm | sonnet |
| [508021-granular.md](508021-granular.md) | M87-granular | sonnet |
| [508022-ep-organ-strings.md](508022-ep-organ-strings.md) | M87-ep-organ-strings | sonnet |
| [508023-instrument-browser.md](508023-instrument-browser.md) | M87-instrument-browser | haiku |
| [508024-launcher-model.md](508024-launcher-model.md) | M87-launcher-model | sonnet |
| [508025-launcher-schedule.md](508025-launcher-schedule.md) | M87-launcher-schedule | sonnet |
| [508026-launcher-record.md](508026-launcher-record.md) | M87-launcher-record | sonnet |
| [508027-launcher-arrangement.md](508027-launcher-arrangement.md) | M87-launcher-arrangement | sonnet |
| [508028-launcher-ui.md](508028-launcher-ui.md) | M87-launcher-ui | haiku |
| [508029-debt-B.md](508029-debt-B.md) | M87-debt-B | sonnet |
| [508030-help-demo-B.md](508030-help-demo-B.md) | M87-help-demo-B | haiku |
| [508031-T03-B.md](508031-T03-B.md) | M87-T03-B | sonnet |
| [508032-REVIEW-B.md](508032-REVIEW-B.md) | M87-REVIEW-B | sonnet |
| [508033-QA-B.md](508033-QA-B.md) | M87-QA-B | sonnet |
| [508034-prep-B.md](508034-prep-B.md) | M87-prep-B | sonnet |
| [508035-R-release-B.md](508035-R-release-B.md) | M87-R-release-B | sonnet |

### Slice C (15 tasks)

| File | Id | Model |
|---|---|---|
| [508036-PQ8-C.md](508036-PQ8-C.md) | M87-PQ8-C | sonnet |
| [508037-doubler.md](508037-doubler.md) | M87-doubler | sonnet |
| [508038-harmonizer.md](508038-harmonizer.md) | M87-harmonizer | sonnet |
| [508039-vocoder.md](508039-vocoder.md) | M87-vocoder | sonnet |
| [508040-tempo-ramps.md](508040-tempo-ramps.md) | M87-tempo-ramps | sonnet |
| [508041-scoring-hitpoints.md](508041-scoring-hitpoints.md) | M87-scoring-hitpoints | sonnet |
| [508042-scoring-display.md](508042-scoring-display.md) | M87-scoring-display | haiku |
| [508043-sound-design-sendto.md](508043-sound-design-sendto.md) | M87-sound-design-sendto | sonnet |
| [508044-vocal-ui.md](508044-vocal-ui.md) | M87-vocal-ui | haiku |
| [508045-help-demo-C.md](508045-help-demo-C.md) | M87-help-demo-C | haiku |
| [508046-T03-C.md](508046-T03-C.md) | M87-T03-C | sonnet |
| [508047-REVIEW-C.md](508047-REVIEW-C.md) | M87-REVIEW-C | sonnet |
| [508048-QA-C.md](508048-QA-C.md) | M87-QA-C | sonnet |
| [508049-prep-C.md](508049-prep-C.md) | M87-prep-C | sonnet |
| [508050-R-release-C.md](508050-R-release-C.md) | M87-R-release-C | sonnet |

### Slice D (14 tasks)

| File | Id | Model |
|---|---|---|
| [508051-PQ8-D.md](508051-PQ8-D.md) | M87-PQ8-D | sonnet |
| [508052-daw-parse.md](508052-daw-parse.md) | M87-daw-parse | sonnet |
| [508053-daw-apply.md](508053-daw-apply.md) | M87-daw-apply | sonnet |
| [508054-daw-ui.md](508054-daw-ui.md) | M87-daw-ui | haiku |
| [508055-AE2-decision.md](508055-AE2-decision.md) | M87-AE2-decision | sonnet |
| [508056-AE2-classify.md](508056-AE2-classify.md) | M87-AE2-classify | sonnet |
| [508057-AE2-preprocess.md](508057-AE2-preprocess.md) | M87-AE2-preprocess | sonnet |
| [508058-debt-D.md](508058-debt-D.md) | M87-debt-D | sonnet |
| [508059-help-demo-D.md](508059-help-demo-D.md) | M87-help-demo-D | haiku |
| [508060-T03-D.md](508060-T03-D.md) | M87-T03-D | sonnet |
| [508061-REVIEW-D.md](508061-REVIEW-D.md) | M87-REVIEW-D | sonnet |
| [508062-QA-D.md](508062-QA-D.md) | M87-QA-D | sonnet |
| [508063-prep-D.md](508063-prep-D.md) | M87-prep-D | sonnet |
| [508064-R-release-D.md](508064-R-release-D.md) | M87-R-release-D | sonnet |

## Activation checklist and planner validation
1. Refresh source evidence, earlier release reports and benchmark/journey gaps; resolve release-map/version split conflict and exact gate filenames. Check collision-free versions, transfer staged readiness/deferral notes within authorized ownership, and verify .als documented-format/licence evidence. No feature approval is implied by this planning artifact.
2. Replace candidate ownership with exact bounded paths/test files, split large checkpoints, bind current prerequisites: plugin hosting/PDC/automation, sampler/arpeggiator/chord track, Combined/markers/Send-to, pitch backend. Sequential Depends is intentionally conservative; it never claims future prerequisites have shipped. Conditional AE2 tasks have explicit deferred resolution, not implicit execution.
3. Keep each slice hygiene first and full independent review/QA/prep/release last; verify no unfinished conditional feature is exposed. Verify quality/licensing/restore gates and truthfully labelled platform gaps. Record fresh STATE/outputs.
4. Planning validation only: headers, unique numbers/ids, numbering continuity, dependency links, numbered checkpoints/done-when clauses, all inventory rows and source-preservation snapshot checked. No product tests/typecheck/build or app screenshots are required/performed for this planning-only task.
