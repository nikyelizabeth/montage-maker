# Task (DRAFT - activation audit required)

Status: draft
Id: TL-keymap-files
Release: 1.8.0
Lane: A
Model: sonnet
Size: medium
Owns: src/shared/shortcuts.ts, src/main/ settings service, src/preload/index.ts if required, test/, docs/
Must-not-touch: stable checkout/data, runner infrastructure, unrelated modules, queues except activated task metadata
Tests: npm run typecheck; test/shortcuts.test.ts; malformed/oversized/prototype and protected settings tests; full npm test and npm run build before final commit
Depends: TL-keymap-core
Output: validated commit SHA(s), actual test output, report and applicable screenshot paths

## Goal
Shortcut import export and presets. Journey: J1 synchronized music-video edit; J2/J7 edit recordings; J3 video podcast; J4 timeline edit. Tooling and gates protect every currently possible journey stage.

## Numbered checkpoints
1. Audit exact existing symbols/tests and applicable source lines; narrow ownership and record missing behavior/dependency evidence. Done when the bounded patch plan and fixture assertions are written; no verified work repeated.
2. Complete this bounded slice. Done when: Treat JSON as untrusted: capped size/count/string length, strict schema/version, no executable values/prototype pollution or path access; preview conflicts then atomic apply/undo/reset. Own mapping tables for Montage, Premiere-like, Final Cut-like, Resolve-like, Ableton-like; no copied manuals. Protected export/settings follow central encryption.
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


## Preservation
Full original follows verbatim. Union across explicitly linked split tasks preserves every criterion. Historical version/prep paths route to current milestone at activation; do not edit old queues. E1 essential ripple is audited, roll/slip/slide completed here. Original stronger two-full-suite verification remains binding.

```text
# Task

Status: queued
Model: sonnet
Id: E6-shortcuts

## Goal: Customisable keyboard shortcuts and J/K/L (owner request 2026-11-03 16:17, for 1.6.32)
Shortcut editor (Preferences > Keyboard): search, rebind, conflicts, reset; preset maps (Montage Maker default, Premiere-like, Resolve-like); import/export JSON. J/K/L shuttle (J reverse, K stop, L forward, repeated presses speed up, K+J/L frame step) using the existing reverse playback.

- Commit: `Keyboard: custom shortcuts and J/K/L shuttle`.
- Release note goes into planning/queue/0790-9dy-prep-1.6.32.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.

```
