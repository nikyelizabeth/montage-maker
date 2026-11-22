# src/shared module contract

## Purpose and ownership

Pure shared model and serializable contracts. Ownership: Shared model/contract maintainers (role; no individual owner is inferred).

## Public interfaces and entry points

types.ts; commands.ts; sendTo.ts (CX-5 Send-to foundation: live vs copy badges, song↔Video / clip→Music, SA4 document links, extension targets); music/model.ts; music/automation.ts; music/inputPresets.ts (R12b input assignment presets + multi-input plan; Labs `labs.inputPresets`); music/scales.ts (MusicalKey + scale lock/chords; R12b scale-aware piano Labs `labs.scaleAwarePianoRoll`); music/pianoRoll.ts (note edits + ghost notes from other tracks); gameMetadata.ts (optional game-audio metadata + export-profile registry hooks; docs/spec/game-metadata.md); montage/fxPresets.ts (FX-W1 effect stack / transition set / look presets + import conflict preview; main seals via fxPresets.ts); vor/registry.ts; live/scene.ts + live/filters.ts + live/compositor.ts + live/templates.ts + live/browserPolicy.ts + live/browserAdapter.ts + live/privacyCurtain.ts + live/notificationsSuppress.ts + live/obsImport.ts + live/broadcastProfile.ts + live/streamHealth.ts + live/setupRecommend.ts + live/adaptiveBitrate.ts (Live scene model, per-source live-safe VOR filter adapter, program/preview compose via `applyLiveFilterStack`, LV-6 scene templates with thin LiveBrandStyle until SF-8, sandboxed browser-source policy + null-device frames, LV-7 privacy curtain output gate + notification quiet-mode contract, G9-LIVE-1 OBS scene-collection JSON parse/map + import report with no plugin/URL/binary execution, LS-2 broadcast profile helpers, ST-8 stream health snapshots + bounded transition log for adaptive consumers, LV-1 setup wizard advisory recommendations from measured/simulated capacity, LV-2 adaptive bitrate ladder + hysteresis/cooldown policy with dated platform caps; dark behind `liveStudio`); studioFramework/index.ts (ADR-001 contracts) with panelRegistry.ts as its live panel registry; sandbox/policy.ts (RH-2 untrusted-code policy: trust levels, network allow, grants, quarantine, protected-project restriction, native launch request; docs/security/plugin-threat-model.md). Reuse existing module APIs; inspect relevant source comments/specs before substantial edits. Internal helpers are not automatic public extension APIs.

## Permitted and forbidden dependencies

Other pure shared modules; no Electron, Node I/O, React/UI or main/preload implementations. Direction: pure core below adapters/security/services below studio UI; studios never bypass central project-state, security or media-access contracts. Current WARN diagnostics are debt evidence, not permission to add violations.

## Invariants and security

Keep unknown/newer content intact; bounded validation and typed units; pure commands; no secrets, I/O or authorization-by-view-state. Any production data/engine replacement requires the applicable recorded owner gate; feature flags alone are insufficient. Existing recovery fallbacks stay until proven unnecessary.

## Tests and commands

node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/inspector.test.ts test/vor.test.ts. Run proportional targeted checks while working, full checks requested by task/release gates, and regenerate/check docs/MAP.md after inventory content changes.

## Common failure modes and safe modification

Unit/timebase mismatch, destructive normalization, unregistered capabilities; read format-specific contracts first. Name touched modules/acceptance first; make a bounded change; preserve unknown data and originals; test actual failure/recovery cases; record actual output and remaining untested platforms. No unrelated refactoring or speculative framework.

## Gates and adoption

See docs/roadmap/ARCHITECTURE-TARGET-2026-11-06.md and the relevant ADR. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and capture/text/document gates are separate owner decisions. No manual push/tag/publication or stable-checkout edits; only the authorized release script releases.
