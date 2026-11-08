# Task (DRAFT - activation audit required)

Status: draft
Id: TL-frame-persistence
Release: 1.8.0
Lane: A
Model: sonnet
Size: medium
Owns: src/shared/montage/model.ts, src/shared/montage/migrate.ts, src/main/projectFile.ts, test/, docs/
Must-not-touch: stable checkout/data, runner infrastructure, unrelated modules, queues except activated task metadata
Tests: npm run typecheck; test/projectFile.test.ts; test/timebase.test.ts; old fixture recovery and migration tests; full npm test and npm run build before final commit
Depends: TL-frame-boundaries
Output: validated commit SHA(s), actual test output, report and applicable screenshot paths

## Goal
Frame format compatibility and recovery. Journey: J1 synchronized music-video edit; J2/J7 edit recordings; J3 video podcast; J4 timeline edit. Tooling and gates protect every currently possible journey stage.

## Numbered checkpoints
1. Audit exact existing symbols/tests and applicable source lines; narrow ownership and record missing behavior/dependency evidence. Done when the bounded patch plan and fixture assertions are written; no verified work repeated.
2. Complete this bounded slice. Done when: Complete bounded integer-frame timeline persistence adoption under existing format contract. Old scenes/panels/keyframes retain exact visible timing and audio sync; backup/atomic crash-boundary/unknown-field/newer-reader refusal fixtures pass. Check G-MIGRATE applicability before old-data mutation; absent approval keep current reader active and document gated conversion.
3. Verify and document. Done when the Tests commands have real quoted output/counts, applicable app checks and screenshots are inspected, help/tutorials/traceability and map are current, accepted findings/deferred risks recorded and validated checkpoint committed. No fabricated pass or unverified platform claim.

## Binding acceptance and execution
Read docs/MAP.md, touched module READMEs, docs/SECURITY.md, timing/rendering, concept-model, derived-assets and ux-guidelines contracts before changing code. Audit latest CHECKLIST, benchmark and journey results; add only missing behavior. All applicable requirement lines in source-acceptance.txt are acceptance; milestone names override historical numbers. Narrow Owns to exact files at activation. A checkpoint is at most 1-3 hours; split remaining work before review if it exceeds this, preserving all criteria.
Reuse the operation layer, single command registry, undo, shared timeline gestures/components/tokens, Inspector, jobs, scheduler, central media access and project persistence. One drag is one undo transaction; sources never change. Compare/revert/relink and recipes retain source hashes, versions, parameters, licences and actual nondeterministic outputs. No duplicate engine/store, new process or automatic gate approval. Production adoption requires recorded G-DATA/G-MIGRATE/G-MEDIA/G-GPU where applicable; no owner decision means retain existing implementation and continue independent work. I04 reuses established colour transforms after E03/E06; no compositor adoption is implied.
Protected source/derived media, thumbnails, caches, history, settings and backups remain per-profile and encrypted; no plaintext staging or shared cache. Recheck access on lock/profile/decoy transitions, cancel stale work, redact logs. Private Browsing leaves no identifying history/backup. Video-only never starts audio service. RT never waits on IPC/disk/locks/renderer or allocates. Unsupported protected paths refuse safely rather than bypass protection.
All new persisted fields follow versioned atomic write/verify/swap, encrypted pre-migration backups retained at least 30 days, safe defaults and unknown-field preservation; newer files are read-only/refused without mutation. Existing-data conversion requires its applicable gate, never automatic conversion. Save/reopen/restore tests use isolated synthetic fixtures, never real protected files.
UI uses Quick/Standard/Pro consistently without hiding data/changing content; keyboard, focus, screen readers, list alternatives, reduced motion and logical CSS apply. Every visible feature ships truthful docs/help/<studio>/<feature>.md, COVERAGE entry and real app-harness screenshots inspected by the agent. Each newly possible journey stage ships a fixture-based tutorial. PQ-3 English catalogue/placeholders/locale formatting and pseudo-locale apply.
Windows/macOS/Linux tests/build/launch smoke and platform artifacts are required; report tested vs unverified honestly. CPU/low-end fallback, bounded RAM/VRAM, proxy preview, resource priorities and cancellation must hold; no real-time 32K claims. No new arbitrary capacity ceilings. Licence-clean assets/dependencies only; no GPL/AGPL in product without review and owner agreement, LGPL only dynamically linked/replaceable with obligations met. Record licences in docs/DEPENDENCIES.md; codec/FFmpeg changes also update CODEC-LICENSING and notices without changing defaults. If licence-blocked, retain interface, hide unsupported control, enter DEFERRED-FEATURES with reason/unblock/owner decision and report it; never buy/sign/install reference software or silently remove acceptance.
Verification: npm run typecheck and targeted tests during work; full npm test and npm run build before final commit (original preserved tasks additionally require two full npm test runs). Native changes require build:native and hardware-gated native/RT checks. Hardware/app checks use planning/hw.ps1; isolated TEMP data only. Regenerate/check docs:map after source/contracts changes. Never weaken/quarantine safety, encryption, recovery, recording or preview/export tests. Record flaky failures verbatim in docs/FLAKY.md even if rerun passes.
Commit rule: commit each validated checkpoint on develop, subject '<release> <area>: <Id> ... (<Agent>)'; update STATE before every commit/stopping; HANDOFF/CHECKLIST when stage completes. Quote actual output and counts, screenshot paths, accepted review findings and deferred risks in report. No hand push/tag/publish; runner owns release. Never touch master/tags/main checkout, stable data or runner infrastructure. Drafts authorize no execution or queue edits.

