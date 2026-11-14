# Live Studio core 1.7.0 DRAFT

Agent: codex
Status: draft; not an executable queue
Baseline: 7f7df3d on lane-b (draft written); refreshed 2026-11-13 by Claude against develop HEAD 7714a8c6 for release numbering only (no code audit change). Clean tracked tree on entry. Planning only, no product behavior or test pass claimed.

Journey status first: no newly passing stage established. Targets J2 record screen+camera+mic -> Library -> Video and J7 lesson document -> teleprompter -> local class rehearsal/recording. Public live streaming/class stages remain not yet available until broadcasting 1.7.1.

## Authority and audit
4300 PLAN override fixes 4305..4340 and gates 4345/4347/4348/4349; historical 5301..5399 is superseded. Current RELEASE-MAP is authoritative (refreshed 2026-11-13 after the 2026-11-12 renumbering): AI 1.6.16, colour 1.6.18, effects/brand kit 1.6.19, compositing 1.6.20, capture core 1.6.21, Documents core 1.6.22 (immediate predecessor of 1.7.0), Live broadcasting 1.7.1, Live pro 1.8.6, Live integration 1.8.22. Old numbers in the source addenda are historical. PQ work kept inside explicit override range rather than historical ...80 rule. All source text retained with byte hashes; original feature inventory rows retained exactly, no status invented.

Source inspection: MAP lists shared VOR, colour, documents, services/bridge/UI and audio. Inventory LS-1 and all 12 selected core rows have no implementation evidence. Search for liveStudio/Live Studio/teleprompter in src found no current Live entry point. Existing src/shared/sceneCapture.ts and renderer preview/capture.ts are not a proven live writer; existing audioRecording/recordingStore are audio foundations, not proof of protected video capture. Reuse candidates: shared advancedLayout/montage/layouts, VOR/colour policy, preview shaders/capture, keyring/redactUrl/logRedact, audio recording/protection/journals, document links and Library/resolver jobs. This is a bounded source/inventory audit, not an in-app certification; activation must inspect exact finished predecessor implementations and their reports.

## Unreleased predecessors / readiness check
PQ-1/PQ-2 diagnostics/versioned backup/restore 1.6.7; mixer/routing/cue/plugin safety 1.6.8..1.6.12 (Send-to foundation 1.6.12); shared UX/components/i18n/onboarding foundations 1.6.9..1.6.11 (Foundations milestone for shared data/operation contracts: not yet approved, see Map-conflict note); AI local manager/resource tiers/data contracts 1.6.16; I04/E03 colour 1.6.18 and E06/TextSpec gate (map row says before 1.6.15, now a 1.6.15 Music-video release: conflict flagged); effects/brand kit/presets 1.6.19; shared layout/compositing 1.6.20; E05/G-CAPTURE plus I06 crash-safe writer, source guard, audio permissions, navigation 1.6.21 (map row says G-CAPTURE before 1.6.17: conflict flagged); Documents/E07/G-DOCS links/scripts 1.6.22 (map row says G-DOCS before 1.6.18: conflict flagged). These are dependencies, NOT assumed done. QA-1.6.22 must pass before dependency refresh begins.

Map-conflict note (refresh 2026-11-13): the three "(evaluation)" gate rows in RELEASE-MAP.md (G-TEXT before 1.6.15, G-CAPTURE before 1.6.17, G-DOCS before 1.6.18) were not renumbered with the 2026-11-12 shift. Manager must confirm the intended gate timing; this draft keeps the gates as prerequisites of the release that uses them and does not reschedule them. Detailed checkpoint dependencies are explicit in each draft.

Readiness: compose through existing shared TS source/scene/operation contracts and platform adapters; versioned capabilities brokered by main. Live uses the specified dedicated hidden Chromium renderer only with recorded scoped owner process/engine authority; its design review is a written prerequisite, not a migration permission. I04 studio transforms and T03 cross-studio journeys are applicable APPROVED IMPLEMENTATION. I06 is PRODUCTION MIGRATION and requires recorded G-CAPTURE adoption; E05 experiment alone is insufficient. No new engine programme, alternative clocks, store, GPU/shared-memory migration or native text layout. All applicable G-DATA/G-MIGRATE/G-MEDIA/G-GPU scopes remain gated; refusal retains current engine and independent work continues. S1 keyed per-profile domains/no equality oracle, S2 actual outputs+recipes, S3 realistic protected/hidden/decoy/large/incomplete-recording restoration mandatory.

Extension points recorded here because readiness source is outside Owns: bounded program sink permits local writer now and future broadcast independent output; source supervision supports later network reconnect; shared timestamps/colour/projection metadata preserved; permissioned sources and optional vision queues bounded by resource tiers. CPU-only core required with measured limits/offline alternatives, never real-time 32K. Dedicated process approval/virtual-driver licence/signing availability cannot be assumed. No new security policy: protected browser sources remain denied. Protected encode unavailable means refuse rather than plaintext staging.

## Size and activation reconciliation
36 small implementation/support tasks plus four gates is a preservation draft, not a claim this fits the preferred 6-8 feature-task release. Count represents bounded slices of eight feature groups: core scenes/AV/recovery; creator screen+teleprompter/rehearsal; failover/privacy; browser overlays; shared filters; local vision; templates; virtual output/cross-studio. Each checkpoint targets 1-3h; split further if actual missing code exceeds that. Suggested useful activation slices: (A) secure local core/rehearsal with recording recovery, (B) creator tools/privacy/failover/templates, (C) sandboxed overlays/filters/local vision/virtual output. Lane A must evaluate release split and reconcile all affected unpublished maps/versions and repeat support+review/QA/prep/release for each slice before promotion; no feature lost. This Lane B task cannot change RELEASE-MAP/queue or authorize a new release. No split or new numbering applied here.

## Deferred scope preserved
1.7.1: RTMP/RTMPS/platform keys, RTSP/SRT network source acceptance where approved, setup wizard/bandwidth/adaptive bitrate, OBS scene import (never executes plugins), chat/alerts/scheduling/stream health, PF2-6 network-source watchdog plus broadcast reconnect/backoff/backup ingest and independent local recording integration. No credentials in project/logs, OS keyring only.
1.8.6 Live pro: Preview/Program Studio Mode, transitions, scene collections/ISO/replay, noise suppression/monitoring extensions, captions/auto scene switching/graphics/soundboard/Stream Deck/guests. 1.8.22 integration: full Music routing and reactive visuals, multi-angle sync/live-to-edit/post-stream package, optional obs-websocket, SRT/multistream/portrait+landscape/NDI subject to licence. MX-16 shared channels/strips/effects/meters/cue plus safe DAW tap now do not certify later full routing. PF2-6 full original row retained across both releases; no broadcast failover dropped.

## Coverage / task index

| Draft | Preserved scope | Depends |
|---|---|---|
| [4305-LIVE70-PQ8-refresh.md](4305-LIVE70-PQ8-refresh.md) | PQ-8 MT-6 CL-5 | QA-1.6.22 |
| [4306-LIVE70-contract-readiness.md](4306-LIVE70-contract-readiness.md) | LS-1 I04 I06 T03 | LIVE70-PQ8-refresh |
| [4307-LIVE70-scene-model.md](4307-LIVE70-scene-model.md) | LS-1 SP-2 PQ-2 | LIVE70-contract-readiness; PQ-2; shared data/operation contracts (Foundations milestone, awaiting owner; was 1.6.13) |
| [4308-LIVE70-process-lifecycle.md](4308-LIVE70-process-lifecycle.md) | LS-1 PQ-1 | LIVE70-scene-model; owner-approved Live process scope; PQ-1 |
| [4309-LIVE70-source-discovery.md](4309-LIVE70-source-discovery.md) | LS-1 | LIVE70-process-lifecycle; Capture core 1.6.21; G-CAPTURE approval |
| [4310-LIVE70-capture-privacy.md](4310-LIVE70-capture-privacy.md) | LS-1 CC-6 D-005 | LIVE70-source-discovery |
| [4311-LIVE70-compositor-layouts.md](4311-LIVE70-compositor-layouts.md) | LS-1 I04 G9-LIVE-3 | LIVE70-capture-privacy; shared compositing 1.6.20; shared colour 1.6.18 |
| [4312-LIVE70-image-text-sources.md](4312-LIVE70-image-text-sources.md) | LS-1 SP-2 | LIVE70-compositor-layouts; E06 TextSpec evaluation; shared effects 1.6.19 |
| [4313-LIVE70-audio-inputs.md](4313-LIVE70-audio-inputs.md) | LS-1 MX-16 | LIVE70-process-lifecycle; shared mixer/cue 1.6.11/1.6.12; Capture audio 1.6.21 |
| [4314-LIVE70-audio-tap.md](4314-LIVE70-audio-tap.md) | MX-16 LS-1 | LIVE70-audio-inputs; approved tap protocol design |
| [4315-LIVE70-program-writer.md](4315-LIVE70-program-writer.md) | LS-1 I06 CL | LIVE70-compositor-layouts; LIVE70-audio-inputs; I06 Capture writer 1.6.21; G-CAPTURE approval |
| [4316-LIVE70-encrypted-library.md](4316-LIVE70-encrypted-library.md) | LS-1 S1 S2 | LIVE70-program-writer; LIVE70-capture-privacy |
| [4317-LIVE70-recording-recovery.md](4317-LIVE70-recording-recovery.md) | LS-1 RH-1 S3 | LIVE70-encrypted-library; LIVE70-audio-tap |
| [4318-LIVE70-workspace-shell.md](4318-LIVE70-workspace-shell.md) | LS-1 UX-6 | LIVE70-scene-model; LIVE70-image-text-sources; LIVE70-recording-recovery; UX-2/3/7/8 foundations |
| [4319-LIVE70-screen-webcam.md](4319-LIVE70-screen-webcam.md) | NF-13 | LIVE70-workspace-shell; LIVE70-recording-recovery |
| [4320-LIVE70-teleprompter.md](4320-LIVE70-teleprompter.md) | NF-13 CX-5 | LIVE70-screen-webcam; Documents 1.6.22; G-DOCS adoption scope |
| [4321-LIVE70-rehearsal.md](4321-LIVE70-rehearsal.md) | LV-13a | LIVE70-workspace-shell; LIVE70-recording-recovery |
| [4322-LIVE70-source-watchdogs.md](4322-LIVE70-source-watchdogs.md) | PF2-6 core | LIVE70-recording-recovery |
| [4323-LIVE70-privacy-curtain.md](4323-LIVE70-privacy-curtain.md) | LV-7 | LIVE70-source-watchdogs; LIVE70-capture-privacy |
| [4324-LIVE70-browser-policy.md](4324-LIVE70-browser-policy.md) | G9-LIVE-2 RH-2 RH-3 | LIVE70-process-lifecycle; LIVE70-capture-privacy; RH-2 isolation foundation |
| [4325-LIVE70-browser-source.md](4325-LIVE70-browser-source.md) | G9-LIVE-2 | LIVE70-browser-policy; LIVE70-compositor-layouts |
| [4326-LIVE70-source-filters.md](4326-LIVE70-source-filters.md) | G9-LIVE-3 I04 | LIVE70-compositor-layouts; shared colour 1.6.18; effects 1.6.19; compositing 1.6.20 |
| [4327-LIVE70-background-model.md](4327-LIVE70-background-model.md) | LV-4 | LIVE70-source-filters; AI foundation 1.6.16 |
| [4328-LIVE70-background-controls.md](4328-LIVE70-background-controls.md) | LV-4 | LIVE70-background-model |
| [4329-LIVE70-auto-framing.md](4329-LIVE70-auto-framing.md) | LV-10 | LIVE70-background-model; LIVE70-source-filters |
| [4330-LIVE70-scene-templates.md](4330-LIVE70-scene-templates.md) | LV-6 CX-4 | LIVE70-image-text-sources; LIVE70-workspace-shell; shared brand kit/presets 1.6.19 |
| [4331-LIVE70-virtual-camera-adapter.md](4331-LIVE70-virtual-camera-adapter.md) | ST-7 | LIVE70-privacy-curtain; LIVE70-compositor-layouts |
| [4332-LIVE70-virtual-camera-safety.md](4332-LIVE70-virtual-camera-safety.md) | ST-7 LV-7 | LIVE70-virtual-camera-adapter; LIVE70-capture-privacy |
| [4333-LIVE70-send-to-live-video.md](4333-LIVE70-send-to-live-video.md) | CX-5 LS-1 SP-3 | LIVE70-teleprompter; LIVE70-encrypted-library; Send-to 1.6.12; Documents 1.6.22 |
| [4334-LIVE70-resource-platform-matrix.md](4334-LIVE70-resource-platform-matrix.md) | HW-1 PQ-5 PQ-9 UX-9 | LIVE70-auto-framing; LIVE70-browser-source; LIVE70-virtual-camera-safety; LIVE70-audio-tap |
| [4335-LIVE70-onboarding-help.md](4335-LIVE70-onboarding-help.md) | PQ-4 HD-1 HD-3 HD-4 UX-6 | LIVE70-send-to-live-video; LIVE70-scene-templates; LIVE70-rehearsal |
| [4336-LIVE70-i18n-accessibility.md](4336-LIVE70-i18n-accessibility.md) | PQ-3 UX-10 UX-5 | LIVE70-onboarding-help; PQ-3 and UX-2 foundations |
| [4337-LIVE70-demo-tutorials.md](4337-LIVE70-demo-tutorials.md) | PQ-7 HD-2 WJ J2 J7 | LIVE70-i18n-accessibility; LIVE70-screen-webcam; LIVE70-send-to-live-video |
| [4338-LIVE70-benchmark.md](4338-LIVE70-benchmark.md) | QB PQ-9 UX-9 | LIVE70-resource-platform-matrix; LIVE70-demo-tutorials |
| [4339-LIVE70-debt-flags.md](4339-LIVE70-debt-flags.md) | MT-1 MT-2 MT-3 MT-4 D-005 | LIVE70-benchmark |
| [4340-LIVE70-journey-integration.md](4340-LIVE70-journey-integration.md) | T03 RH-1 S1 S2 S3 | LIVE70-debt-flags; LIVE70-demo-tutorials; LIVE70-virtual-camera-safety |
| [4345-REVIEW-1.7.0.md](4345-REVIEW-1.7.0.md) | release gate | all 36 LIVE70 draft task IDs listed in 00-overview.md completed or explicit scope-preserving split |
| [4347-QA-1.7.0.md](4347-QA-1.7.0.md) | release gate | REVIEW-1.7.0; LIVE70-journey-integration; LIVE70-benchmark |
| [4348-prep-1.7.0.md](4348-prep-1.7.0.md) | release gate | QA-1.7.0 Result: done; no unresolved critical/high |
| [4349-R-release-1.7.0.md](4349-R-release-1.7.0.md) | release gate | prep-1.7.0; latest QA-1.7.0 Result: done; no unresolved critical/high |

## Quality and physical-hardware separation
All applicable source lines bind each task and gate; future rows stay deferred. HD help and truthful tutorials are feature acceptance, not postponed to QA. Local synthetic sources validate automation but cannot establish two real cameras/capture cards, mic/system audio, DPI/multi-monitor, virtual-camera receiver or network/platform support. Measure/label Windows/macOS/Linux separately; platform capability gaps explicit. Hardware/RT/app/GPU via planning/hw.ps1; isolated TEMP data only. No installs/reference accounts/purchases. Benchmark OBS comparison stays partial if not already available; no invented score, throughput or support state.

First task refreshes deps/current-major advisories and separates major upgrade planning. Debt task is bounded audit/justified cleanup at seams (D-005 applied per protected path); current debt has no Live-specific refactor to invent. Every new temporary flag gets retirement criteria; no recovery fallback removed. QA includes full unit/native/typecheck/build, audit:release, bench:budgets, health:check, journeys, docs:map:check, fixed-seed crash/restore/downgrade, recording torture, adversarial browser isolation, independent sonnet review and UX/accessibility/help evidence. Failing then passing tests recorded in FLAKY; protected/security/recording tests never quarantined. No unresolved critical/high may release. Runner alone publishes; virtual driver/signing purchases stay owner needs, core independent progress continues.
