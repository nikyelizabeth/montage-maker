# Task (DRAFT - activation audit required)

Status: draft
Id: AU85-ARCH6-adapter
Release: 1.8.5 (Audio + Auto Montage; reconcile milestone/version at activation)
Lane: A
Model: sonnet
Size: medium
Owns: src/main/ existing mix and audio adapters, src/renderer/ preview audio adapter, src/shared/ audio contracts, native/audio-service/ existing mix, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted existing tests resolved at activation; full npm test; npm run build; native/harness checks if affected
Depends: AU85-ARCH6-parity
Output: validated checkpoint commit SHA(s), evidence report

## Goal
Incrementally route audio-bearing projects through existing service behind flag; keep device-free offline export and existing fallback; never start service for video-only/silent project.

## Numbered checkpoints
1. Audit exact current implementation/contracts and source ledger for this slice. Done when missing behaviour, reused symbols, bounded file ownership, prerequisite report/gate evidence and real fixture/test commands are recorded; do not redo verified work.
2. Implement bounded compatible slice. Done when: Parity suite passes each routing flag and fallback; service failure never corrupts project/export; classify audio-bearing content using current lifecycle contract; no new process/engine or policy inferred.
3. Verify and document. Done when targeted/typecheck and final full test/build outputs are quoted, affected native checks pass, real harness screenshots inspected for visible behaviour, help/tutorial/COVERAGE updated, map regenerated/checked after source/contracts change, and checkpoint committed. Scope exceeding 1-3h checkpoints splits before review with acceptance retained.

## Binding execution and shared acceptance
Read docs/MAP.md, touched module README/contracts, security, timing/rendering and lifecycle specs first; activation narrows draft Owns to exact files/symbols and actual tests. Each checkpoint is at most 1-3h: split remaining work before review rather than expose partial functionality. All applicable verbatim source-acceptance.txt requirements are acceptance; milestone names override stale numeric references, future items remain deferred.
Use existing shared DAW engine/mixer/analysis/automation and operation registry, no second stack; pure shared logic has no I/O/Electron/React. Main owns authorization, media resolution and persistence. Video-only/silent projects never start audio. One project across workspaces; switching never changes content, interrupts recording/export or loses plugin state. Sample/frame/tick conversions use timebase.ts, rational fps and shared transport; device-free offline and device-loss recovery remain.
Protected sources and ALL derived analysis/audio/presets/IR/backups stay encrypted per profile, never plaintext temp/shared cache; no service keys, no cross-profile equality oracle (S1). Lock/cancel invalidate pending generations. RT callback never allocates, waits on IPC/disk/locks or renderer. New worker/process registers existing diagnostics with redacted logs. Sources immutable; actual nondeterministic output AND versioned recipe/source hashes/model/params/seed/licence retained (S2); A/B, revert/relink/recreate/freeze where meaningful. Format version/unknown fields, atomic backup before migration, newer refusal and safe downgrade preserved; S3 realistic restore fixtures required.
Local-first CPU/offline fallback or honest unsupported capability; no silent cloud fallback. User key sealed by existing key broker, never logs/projects; deny insecure Linux basic_text. Protected cloud jobs require explicit per-use consent AND supported RH-3 authorization model; absent support refuse. No automatic upload, unauthorized cloning, shared key, purchase/account creation or ongoing Mirage cost.
Proprietary distribution policy: no GPL/AGPL product bundle/link without review plus owner agreement; LGPL only dynamic/user-replaceable with obligations. Exact dependency/model/IR/demo terms and notices in docs/DEPENDENCIES.md (audio licences register where used). If unavailable keep interface and record DEFERRED-FEATURES reason/unblock/owner decision; hide feature. No licence conclusion. Codec/encoder/FFmpeg change updates CODEC-LICENSING/notices, never changes defaults/build for licensing without owner.
Reuse UX guidelines/shared components/tokens/commands; variants need written reason and QA. Quick/Standard/Pro never discard or hide modified data; keyboard/list alternatives, focus, screen-reader checks where feasible, pseudo-locale/logical CSS. Each visible feature ships current docs/help page/COVERAGE, shortcuts/limits/troubleshooting and inspected real harness screenshots; newly possible journey stage truthful tutorial. J1 recording/mixing/music-video/edit/export/reopen, J3 cleanup and J4 sound mix are target stages.
Windows/macOS/Linux tests/build and launch evidence required for affected artifacts; label tested/unverified and platform gaps honestly. Hardware/native/harness through planning/hw.ps1 wrapper with isolated TEMP MONTAGE_USER_DATA/MM_DATA. No stable checkout/data or runner files touched.
Checks: npm run typecheck; relevant node --import ./test/ts-hooks.mjs --test test/<actual>.test.ts; full npm test and npm run build once before final task commit, native checks if touched. Original held tasks retain stronger full-suite-twice acceptance. Regenerate/check docs:map after source/contract changes. Never quarantine/weaken security/encryption/integrity/recovery/recording/parity tests. Quote real output, flakes to docs/FLAKY.md. New temporary flags get docs/FLAGS owner/purpose/retirement; preserve recovery fallback. Production replacement/conversion requires recorded applicable G-DATA/G-MIGRATE/G-MEDIA/G-GPU or capture/text/document gate; roadmap approval/flag/test alone is no adoption approval. Independent compatible work continues.
Commit rule: commit each validated checkpoint on develop after relevant checks with "<release> audio: <Id> ... (<Agent>)"; update STATE before every commit and stopping, report Agent/tests/screenshots/findings/deferred risks/commit SHA. This is an implementation-task rule, not permission for this Lane B draft to switch branch. Never manual publish/push/tag; release runner only.

