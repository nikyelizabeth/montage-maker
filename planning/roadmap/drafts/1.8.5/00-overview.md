# Audio + Auto Montage 1.8.5 - DRAFT

Agent: codex
Planning complete; activation audit required. No implementation or queue activation performed.
Baseline: lane-b, db47e5f, 2026-11-07. Existing dirty planning/CODEX-TASK.md, planning/app/checks/codex-daw-soak.mjs and planning/app/checks/codex-music-visibility.mjs are untouched. git log develop..lane-b returned no commits.

## Authority and bounded acceptance
PLAN-draft-1.8.5 owns only this directory plus explicitly required report/task/log bookkeeping. No tracked edit, commit, queue/map change, merge or branch switch. Historical moved-to-develop text is superseded by current explicit Lane B task. Tests: none for this planning task; all test commands in drafts are future acceptance, no runtime pass asserted.
Current map names this milestone 1.8.5; pending owner-approved 1.6.12 split shifts later unpublished versions by two at activation. Resolve milestone names then, never blindly activate these version numbers. Assigned draft prefix starts 500001; live PLAN override is 5002-5030, review 5033, QA 5035, prep 5036, release 5037, optional second-part prefixes 5037za..zz. Do not directly enqueue six-digit draft names. Activation planner reconciles range/versions, dependencies and all later unpublished references within its authority; published versions unchanged. No new release is adopted by this draft.

## Baseline audit: source evidence only
- src/shared/music/analysis.ts already has AnalysisRef/Data with RMS/bands/onsets/beats/tempoBpm, bounded validators, private/shared storage selection, versioned keys, eventFrames and deterministic TEST RMS analyser. Header says real beat/band analysers plug in later. These contracts do not prove beat detection or encrypted cache runtime integration works.
- src/shared/music/automation.ts provides shared sample/musical anchored curves, keyframe conversion and evaluation through timebase.ts. A1/MX14 reuse this and existing clip gain; never create waveform-specific automation semantics.
- src/main/mix.ts still imports masterFilters/integratedLufs and builds FFmpeg amix, event fades, measured loudness, sumEvents; mixGraph.ts LIMIT=0.891. Existing rendering-architecture spec names browser Web Audio preview, native service, migration stage 3 and fallback after one release. Do not assume migrated merely from roadmap text.
- Targeted filename search found no beat/duck/denoise/voiceover/ElevenLabs/spectral/Auto Montage-named implementation/test file. This is bounded search evidence, not exhaustive proof of absence. CHECKLIST's current synth single-advance/crossfade entries are not A4 completion, and future audio/ElevenLabs checkbox is unchecked. Six old task bodies are therefore retained unchanged; activation does symbol-level missing-only audit against whatever earlier releases actually ship.
- Existing regression anchors found: test/musicArch2.test.ts, musicModel.test.ts, musicMixer.test.ts, musicJourney1.test.ts, mix.test.ts, audioRender.test.ts, audioRecording.test.ts, audioProtected.test.ts, audioServiceMissing.test.ts, derivedAudio.test.ts and native/audioRecordingNative.test.ts. They were not run by this planning task. Newly named feature tests must be added/resolved at activation.
- Read shared/main/renderer contracts: shared pure core below main authorization/persistence below UI; view state never authorizes media. No source or module contract changes here, so no map regeneration needed.
- docs/benchmarks/real-world currently contains README only, explicitly no recorded reference run. No score or benchmark gap is invented. AU-journey-bench must refresh actual baseline at activation. docs/DEBT D-001/D-007 offers bounded validator-cycle/complexity work only if still relevant; D-005 is a protected staging constraint, never a cleanup waiver.

## Proposed release split (not activated)
32 implementation/support tasks exceed assigned ~15 and ordinary 6-8 feature target. Propose four user-visible slices, with fresh PQ8/help/i18n/demo/review/QA/prep/runner gates for EACH part; supporting work does not replace feature help in the feature task. Actual task estimates at activation can split further into 1-3h checkpoints.
A: 'Beat edits and clean voice-over' - audit, K7 analysis/edit, A1, K8, A2, A3, A4 crossfade/SFX (9 bounded feature slices; if audit finds these too large, separate voice-over/cleanup from beat editing). This completes recording/cleanup/music-video editing gaps using existing mixer, preserving every original.
B: 'Consistent mix and intelligent levels' - ARCH6 baseline/adapter/retirement, MX11/12/13/14 (7). Keep old fallback for no-service/recovery and until one release parity use; no premature path deletion.
C: 'Creative effects and audio repair' - MX15 convolution/amp-vocal, NF7 spectrogram/repair (4); independent of provider purchases and licence-gated music. Route on approved B where required.
D: 'Editable Auto Montage and optional generated audio' - NF1 scoring/timeline, EL1/EL2 and SF26 licence/generation (6). NF1 can ship without optional assistant or licensed generator. SF26 conditional generation stays hidden/deferred if no verified commercial-output licence; absent approval must not hold independent deterministic montage work.
AU-debt-flags and AU-journey-bench span actual touched modules in each part; ~one relevant cleanup per 5-7 feature tasks, record skip if no relevant debt. Full J1 smoothness remains final milestone target, never claimed by early partial slice. No acceptance removed, no migration auto-approved. This proposal is supplied for manager activation; authoritative RELEASE-MAP remains untouched under draft ownership.

## Feature and source routing
K7 -> analysis/edit (full original in edit); K8 -> ducking; A1 -> envelope; A2 -> cleanup; A3 -> voiceover; A4 -> crossfade/SFX (full original in SFX). Full original body means every old common rule, including full npm test twice, actual screenshots and preview/export comparisons, stays acceptance. Historical versions/prep task destinations route to current milestone prep; no accidental edits of old queue files.
AU-EL1/2 -> narration/transform: optional BYOK, charge warning, sealed key, consent per upload, no cloning; preview/place/edit/revert; no Mirage billing. DAW-OVERLAP -> audit plus all old feature tasks, shared engine/mixer, no duplicate stack. ARCH-6 -> parity/adapter/retirement, flag/fallback and phased default, no silent-video startup. The source statement 'all projects use service' is bounded by binding video-only/silent lazy rule: audio-bearing work only using current lifecycle semantics, documented in audit.
MX11/12/13/14 -> dedicated tasks; MX15 -> convolution and amp-vocal, preserving user/licence-clean IRs, DI guitar/bass, podcast/rap/singing/voice-over and MX6 reuse. NF1 -> score/timeline includes all scoring inputs, NF3/NF6, deterministic seed, decision list, ordinary timeline, length/aspect/style, no repeats, regenerate/keep/exclude/more-less, optional assistant only. NF7 -> spectrogram/repair includes time-frequency selection, clicks/coughs/ringing/hum, A/B, non-destructive render and predeclared measured artifact threshold. SF26 -> explicit licence gate and conditional generation with AI label/source/licence and durable output.
All 17 inventory rows (K7 K8 A1-A4 AU-EL1..2 DAW-OVERLAP ARCH-6 MX11..15 NF1 NF7 SF26) are accounted for. Complete source texts/hashes in source-acceptance.txt/source-manifest.json preserve provenance, not implementation evidence. Apply applicable milestone requirements and cross-cutting lines, not unrelated future feature scheduling.
PQ1/2 -> diagnostics/atomic versioned persistence in every affected task; PQ3 -> AU-i18n; PQ4/HD1..5 -> every feature plus AU-help-onboarding; PQ5 -> every task/QA/prep all three platforms, honest unsupported hardware; PQ7 -> AU-demo; PQ8/MT6 -> FIRST refresh/support/advisories/major plan; PQ9/QB -> journey-bench/QA measured regression/budgets.
MT1..5/flags/flakes -> AU-debt-flags and per-task gates, no safety quarantine; MT9/10 -> current contracts/help/support audit; DR/IR/ME/HI -> relevant health/journey/update rollback evidence, existing incident runbook preserved. RH1 -> QA rolling/pre-migration restore/kill/hash/downgrade; RH2 -> existing plugin isolation preserved, no new host; RH3 -> provider tasks fail closed where authorized protected processing unavailable; RH4 -> source manifest and review coverage.
SP1 -> reuse metadata/fingerprints, no destructive duplicate cleanup; SP2/UX -> shared widgets/gestures/undo/Inspector, written variants, accessibility/list alternatives; SP3 -> actual derived output and recipe plus compare/revert/relink, sources untouched. Hardware adaptive -> priority RT/record/live before UI/preview/export/AI, bounded workers, CPU fallback, optional on-demand models, no startup downloads. Workspaces -> immediate nondestructive switches and independent layouts, synchronized transport, standalone utilities unaffected.
Reversed cadence retained only as history; latest breadth-first milestone/map and owner licensing split win. I04/T03 readiness routing below prevents unintended engine adoption.

## Readiness check and proposed extension points
Fits existing two-engine coordinator: shared timing, automation, analysis, validated operations, main broker, jobs and native mixer. No new engine/data store/process required. Use stable media ids/resolvers and plain serializable recipes/decisions; no paths or service handles in pure shared data. Extension points: analyser id/version plus bounded spectral selections; capability-declared repair/generation adapters; actual output retention and stale-source hashes. Record these in ARCHITECTURE-READINESS at authorized activation if new; this draft cannot edit outside Owns.
I04: preserve existing approved colour path for shot scoring/UI thumbnails/export; E03/E06 prerequisites remain if colour/text integration changes. No independent colour conversion, no new renderer. T03: journey-bench plus QA update/format rollback, cross-studio save/reopen/soak. S1 per-profile keyed stores/no equality oracle; S2 actual nondeterministic outputs+recipes; S3 normal/protected/hidden/decoy/large/incomplete recording crash/restore cases. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and G-CAPTURE/G-TEXT/G-DOCS owner decisions remain exact-scope prerequisites if triggered; no approval inferred from this plan, flags or parity success.

## Licence-sensitive work and deferral
A2 optional denoise weights, MX15 IR/DSP, SF26 weights/runtime/service/commercial-output terms, EL provider terms, native JUCE and PQ8 all require exact licence evidence/notices. No specific model/provider is selected or approved here, no unsupported legal finding. SF26 default is unverified/hidden until dedicated gate passes; retain adapter/interface and record DEFERRED-FEATURES reason/unblock/decision if unable to ship. Same rule for any forbidden backend/model; never silently delete approved feature. No GPL/AGPL bundle/link without owner agreement and review; LGPL dynamic/replaceable only, no purchase/signing/account creation. No codec/default/FFmpeg build switch is proposed.

## Task index

| Draft file | Scope |
|---|---|
| [500001-PQ8-refresh.md](500001-PQ8-refresh.md) | AU85-PQ8-refresh |
| [500002-AU-audit.md](500002-AU-audit.md) | AU85-AU-audit |
| [500003-K7-analysis.md](500003-K7-analysis.md) | AU85-K7-analysis |
| [500004-K7-edit.md](500004-K7-edit.md) | AU85-K7-edit |
| [500005-A1-envelope.md](500005-A1-envelope.md) | AU85-A1-envelope |
| [500006-K8-ducking.md](500006-K8-ducking.md) | AU85-K8-ducking |
| [500007-A2-cleanup.md](500007-A2-cleanup.md) | AU85-A2-cleanup |
| [500008-A3-voiceover.md](500008-A3-voiceover.md) | AU85-A3-voiceover |
| [500009-A4-crossfade.md](500009-A4-crossfade.md) | AU85-A4-crossfade |
| [500010-A4-sfx.md](500010-A4-sfx.md) | AU85-A4-sfx |
| [500011-ARCH6-parity.md](500011-ARCH6-parity.md) | AU85-ARCH6-parity |
| [500012-ARCH6-adapter.md](500012-ARCH6-adapter.md) | AU85-ARCH6-adapter |
| [500013-ARCH6-retirement.md](500013-ARCH6-retirement.md) | AU85-ARCH6-retirement |
| [500014-EL1-narration.md](500014-EL1-narration.md) | AU85-EL1-narration |
| [500015-EL2-transform.md](500015-EL2-transform.md) | AU85-EL2-transform |
| [500016-MX11-gain.md](500016-MX11-gain.md) | AU85-MX11-gain |
| [500017-MX12-masking.md](500017-MX12-masking.md) | AU85-MX12-masking |
| [500018-MX13-assistant.md](500018-MX13-assistant.md) | AU85-MX13-assistant |
| [500019-MX14-quantize.md](500019-MX14-quantize.md) | AU85-MX14-quantize |
| [500020-MX15-convolution.md](500020-MX15-convolution.md) | AU85-MX15-convolution |
| [500021-MX15-amp-vocal.md](500021-MX15-amp-vocal.md) | AU85-MX15-amp-vocal |
| [500022-NF1-score.md](500022-NF1-score.md) | AU85-NF1-score |
| [500023-NF1-timeline.md](500023-NF1-timeline.md) | AU85-NF1-timeline |
| [500024-NF7-spectrogram.md](500024-NF7-spectrogram.md) | AU85-NF7-spectrogram |
| [500025-NF7-repair.md](500025-NF7-repair.md) | AU85-NF7-repair |
| [500026-SF26-licence-gate.md](500026-SF26-licence-gate.md) | AU85-SF26-licence-gate |
| [500027-SF26-generation.md](500027-SF26-generation.md) | AU85-SF26-generation |
| [500028-AU-debt-flags.md](500028-AU-debt-flags.md) | AU85-AU-debt-flags |
| [500029-AU-i18n.md](500029-AU-i18n.md) | AU85-AU-i18n |
| [500030-AU-help-onboarding.md](500030-AU-help-onboarding.md) | AU85-AU-help-onboarding |
| [500031-AU-demo.md](500031-AU-demo.md) | AU85-AU-demo |
| [500032-AU-journey-bench.md](500032-AU-journey-bench.md) | AU85-AU-journey-bench |
| [500033-REVIEW-1.8.5.md](500033-REVIEW-1.8.5.md) | AU85-REVIEW-1.8.5 |
| [500034-QA-1.8.5.md](500034-QA-1.8.5.md) | AU85-QA-1.8.5 |
| [500035-prep-1.8.5.md](500035-prep-1.8.5.md) | AU85-prep-1.8.5 |
| [500036-R-release-1.8.5.md](500036-R-release-1.8.5.md) | AU85-R-release-1.8.5 |
