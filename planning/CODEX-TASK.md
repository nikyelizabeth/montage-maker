## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (DAW-D10 checkpoint 3b)
Done: D10-cp1 pure reference sampler voice src/shared/music/samplerVoice.ts. D10-cp2 design docs/spec/2026-11-07-daw-d10-native-sampler-design.md, senior-engineer reviewed. D10-cp3a oracle gains optional fadeAt/fadeFrames steal fade + samplerFade. D10-cp3b native SamplerSource.h (Voice + pool + ghost steal fade + atomic underruns) + ClipBuf::wipe in destructor + sampler_test.cpp vs golden header (test/samplerGolden.test.ts) + test/samplerNative.test.ts; mm-sampler-test built by build:native; typecheck clean; clip/playback/dsp native tests still pass.
Done also: D10-cp4a control-side SamplerBudget (cap kMaxStoreFrames/4, over-cap error string, release clamps) + tests (budget; unwritten/dropped page counts an underrun so offline export can fail on it).
Done also: D10-cp5 pure zone selection src/shared/music/samplerZones.ts (key ranges, velocity layers, round-robin, velocityGain) + test/samplerZones.test.ts 4/4, typecheck clean. Pitch/envelope/sample-start already in samplerVoice; sampler patch import/export not started.
Done also: D10-cp4b-offline SamplerOfflineFeed.h (OfflineFeed on a private offline Engine) + OfflineFeed::after() hook so a sampler underrun (missing page) FAILS the offline render; native test "sampler offline feed" (complete sample renders audio, dropped page fails, bad track refused); samplerNative/polySynthNative/rtEngine tests pass, typecheck clean.
Design review DONE 2026-11-07 (senior-engineer, verdict proceed with changes): (1) do NOT refactor LiveSynthSource inside 4c; commit A = extract MailboxCore (push/clear/pop) with LiveSynthSource semantics unchanged and existing host tests re-run unchanged; commit B = LiveSamplerSource on that core, own renderMono loop and own supported-event predicate (PolySynthSource::supported is synth-specific; CC64 sustain must be implemented or rejected, not dropped); SourceHost sources array becomes a small base pointer but addSource keeps returning the concrete type; kHostMaxSources and duplicate-track check shared across kinds. (2) Last shared_ptr<ClipBuf> must never drop on the audio thread (wipe() zero-fill): audio thread uses raw const ClipBuf* only, owning shared_ptrs live in a separate control-side member, reclaimed via HostSlot::unpublish; test destructor runs on the control thread and unload-while-voice-active gives an underrun. (3) Zone table: immutable const vector built before activate(), raw ptr + resolved Params, size cap, null/length>=1 validation, precomputed 128 x velocity-layer index (O(1)), golden vectors vs samplerZones.ts; round-robin counters reset in rebind and panic. (4) rebind kills pool, ghosts, ageCounter; define live note-off for stolen/ghosted voices via fixed-size held-note map. (5) SamplerBudget reserve before table build, release on reclaim not retire. (6) Tests: 257-event overflow, HostMuted latch, cancel+rebind with held voices, steal ghost under live input, mixed synth+sampler host, duplicate track across kinds, shared kHostMaxSources. IPC/instrumentPrepare sampler kind is a later checkpoint with its own review (ClipBuf handle resolution, sender check, protected staging).
Done also: D10-cp4c commit A = MailboxCore extracted from LiveSynthSource (SourceHost.h, semantics unchanged; build:native ok, polySynthNative + samplerNative pass).
Done also: D10-cp4c commit B = HostedSource base + LiveSamplerSource in SourceHost.h (zone table w/ 128x128 group index + round-robin, velocity gain, CC64 sustain, CC120/121/123, steal ghosts, held-note map, raw ClipBuf* on audio thread with control-side owners, SourceHost::addSampler sharing cap/duplicate rule) + native tests native/audio-service/test/live_sampler_test.h (polySynthNative + samplerNative pass, typecheck clean, RT allocations=0).
Next action: D10-cp4d protocol/IPC: instrumentPrepare sampler kind (ClipBuf handle resolution, sender check, protected staging, SamplerBudget reserve before addSampler / release on reclaim) behind musicStudio — needs its own senior-engineer design note first (new IPC surface); then control-side pump lookahead, wire samplerZones.ts zones to SamplerZoneSpec, then UI/help/harness (cp6).
Failing: none
Files in progress (uncommitted): none of mine; tree was dirty on entry (planning/app/checks/*, planning/reports/*, docs/help/music/images/*.png, deleted queue 3431b/3431c) and is left uncommitted.

Manager note 02:16 PT: before your next commit, check `git status`: uncommitted docs/help/music/images/*.png (help screenshots from DAW-D7/D7b/D7c, made with npm run help:shot) belong to finished tasks - commit them in their own commit ("1.6.8 docs: help screenshots for DAW-D7"). Leave planning/ files alone (runner/manager own them; planning/ is not product code).

# Task

Status: ready
Model: sonnet
Id: DAW-D10
Release: 1.6.8 DAW MIDI and instruments

## Goal
Sampler audio scheduling. Real sampler in existing native graph using existing protected audio reader/pump; pitch/envelope and sample starts; bounded page streaming, cache ownership, underruns explicit; no protected plaintext decode files.

Dependencies: D0 D1 D8. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.8, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
- Multisample mapping, velocity layers, round-robin, envelopes, pitch/time modification, and sampler patch import/export where licensing permits.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
bit-exact unity samples; pitch/envelope tolerances; page boundaries; protected temp scan; native render parity. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.
