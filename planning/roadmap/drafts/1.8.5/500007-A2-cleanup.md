# Task (DRAFT - activation audit required)

Status: draft
Id: AU85-A2-cleanup
Release: 1.8.5 (Audio + Auto Montage; reconcile milestone/version at activation)
Lane: A
Model: sonnet
Size: medium
Owns: src/shared/ audio effect schema, src/main/ processed audio adapter, src/renderer/ audio Inspector, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted existing tests resolved at activation; full npm test; npm run build; native/harness checks if affected
Depends: AU85-AU-audit
Output: validated checkpoint commit SHA(s), evidence report

## Goal
Noise reduction afftdn/arnndn pinned licence-verified model and voice clarity highpass/presence/de-esser/light compression amount; same derived audio for preview/export.

## Numbered checkpoints
1. Audit exact current implementation/contracts and source ledger for this slice. Done when missing behaviour, reused symbols, bounded file ownership, prerequisite report/gate evidence and real fixture/test commands are recorded; do not redo verified work.
2. Implement bounded compatible slice. Done when: Generated noise/speech fixtures measure improvement and preserved signal against declared thresholds; optional job digest/cancel/retry and encrypted cache scan; unsupported model remains hidden/deferred.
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


## Preservation: original held task (verbatim)
Release routing only: historical prep/version/commit names below route to this milestone current prep task; every acceptance line remains. DAW-OVERLAP uses shared services. Companion task holds missing split slice where named.

# Task

Status: queued
Model: sonnet
Id: A2-noise-reduction

## Goal: Noise reduction and voice clarity (owner request 2026-11-03 16:17, for 1.6.33)
Per clip audio: noise reduction (afftdn / arnndn with a bundled-or-downloaded model, pinned), voice clarity (highpass + presence EQ + de-esser + light compression preset), amount slider; Preview via a rendered proxy of the processed audio (cached, protected rules) so it matches export.

- Commit: `Audio: noise reduction and voice clarity`.
- Release note goes into planning/queue/0860-9ey-prep-1.6.33.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
