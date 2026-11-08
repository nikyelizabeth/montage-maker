# Task (DRAFT - activation refresh required)

Status: draft
Id: tether-design
Release: 1.8.24
Lane: A
Model: sonnet
Size: medium
Owns: docs/spec/image-tethering.md, docs/DEPENDENCIES.md, planning/roadmap/DEFERRED-FEATURES.md
Must-not-touch: Stable checkout/data; runner/release scripts; unrelated modules; queues outside activated task; other lane ownership
Tests: npm run typecheck; targeted tether-design fixtures (bind exact files/commands in checkpoint 1); full npm test and npm run build at final implementation checkpoint; relevant hardware/platform checks via planning/hw.ps1
Depends: contract-license-audit
Output: validated SHA(s), actual test output, planning/reports/tether-design.md

## Goal: IG2-1 camera safety contract
Journey stage: J5 stage 1
Acceptance: Specify USB import-on-shot, live view where camera/API permits, session folder and auto-preset, permissions/disconnect/retry/disk-full/cancel. Compare existing capture/import, OS APIs and vendor SDK terms; libgphoto2 LGPL only dynamic/user-replaceable. Done when per-camera/OS tested-vs-untested matrix and encrypted-first landing feasibility are recorded; new process/backend requires independent written design review and applicable owner gate before implementation.

## Numbered checkpoints (1-3h maximum; split before implementation if larger)
1. Audit and bind. Done when applicable ledger lines, actual implementation gaps, exact ownership/contracts/symbols, dependency reports/gates, fixture hashes and runnable targeted commands are recorded; verified work preserved.
2. Deliver bounded behavior or explicit conditional deferral. Specify USB import-on-shot, live view where camera/API permits, session folder and auto-preset, permissions/disconnect/retry/disk-full/cancel. Compare existing capture/import, OS APIs and vendor SDK terms; libgphoto2 LGPL only dynamic/user-replaceable. Done when per-camera/OS tested-vs-untested matrix and encrypted-first landing feasibility are recorded; new process/backend requires independent written design review and applicable owner gate before implementation. Split larger implementation checkpoints before REVIEW/QA preserving all criteria; no unapproved architecture introduced.
3. Verify and document. Done when applicable acceptance/negative/error/undo/reopen checks and final suites have quoted real output, help/tutorial/screenshots current where relevant, map checked if changed, findings/platform gaps recorded, STATE updated and validated work committed. Gate-only tasks require actual decision/report evidence rather than new feature code.

## Binding shared acceptance
Read 00-overview.md and source-acceptance.txt plus originals in sources/: every applicable source line is acceptance, current milestone override wins over historical numbers; future features remain future. At activation read docs/MAP.md and touched module README/contracts, audit exact symbols and narrow Owns before implementing; preserve verified work.
Reuse VOR typed definitions/render plan, existing VDM/link/subject/mask model, shared colour/alpha, TextSpec/crop, AI Enhance/providers/model manager, Auto Montage analysis cache, Library/jobs, main security/keyring/crypto and preview/undo operations. Descriptive models are not runtime executors. No new engine/process/security policy or production migration/GPU adoption without applicable recorded owner gate (G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-CAPTURE/G-TEXT/G-DOCS); keep current backends and independent work. I04 requires E03/E06; T03 applies.
Originals unchanged; retain actual derived outputs AND source ids/hashes, operation/model/version/parameters/seed/licence recipe, compare/revert/relink/freeze/recreate and stale detection where meaningful. Versioned formats preserve unknown fields where safe; atomic backed-up migration and safe newer-version refusal. Never remove recovery fallback or assume nondeterministic output can be recreated exactly.
Protected documents/versions/comments/catalogs/ratings/previews/masks/thumbnails/smart sources/indexes/caches/temp/backups/outputs encrypted per profile; no protected plaintext staging, cross-profile equality oracle, exposed keys or identifying logs. Hidden/decoy/locked boundaries enforced; Private Browsing no identifying history/backups. Local-first AI, explicit per-use cloud consent and cost notice, no automatic cloud fallback. Existing RH-3 ADR distinguishes E2E storage from Authorized cloud processing; no false E2E claims or automatic uploads/telemetry.
Verify model code, weights, output rights and redistribution separately. Proprietary-safe policy: GPL/AGPL not bundled absent reviewed owner agreement; LGPL only dynamic/user-replaceable with obligations. No purchases/signatures/legal conclusions. Licence blockage retains interface plus DEFERRED-FEATURES row (reason/unblock/owner decision) and report, never silent deletion/fake completion. New codec/library changes update DEPENDENCIES, CODEC-LICENSING and notices; no default/FFmpeg-build licensing switch without owner.
Shared logic pure, platform services behind existing interfaces, ids/resolvers not absolute paths. Windows/macOS/Linux compile/test/real applicable runs required; unsupported/untested device/format/OS explicit. Measured hardware classes, checked size/stride arithmetic and RAM/VRAM/disk/tile preflight, priority/lazy lifecycle and CPU/offline core path. No mandatory GPU; video-only never starts audio service; RT never waits for IPC/disk/locks/renderer.
UI shared components/tokens/registries, Ctrl K search, shortcuts/customization/overflow, consistent gestures/undo/Inspector and complete feature inventory. Quick/Standard/Pro preserves content/modified advanced settings. All interaction states/themes/scales 100/125/150/200 percent, responsive sizes, keyboard/accessibility/list alternatives, docking/pop-outs and display workArea/taskbar safety checked. Studio variant needs written reason and consistency QA.
Each visible feature ships current docs/help page/COVERAGE and real app-harness screenshots, newly possible journey stage a fixture tutorial. Isolated TEMP MONTAGE_USER_DATA/MM_DATA, never Stable; Lane B hardware checks use planning/hw.ps1. Targeted tests/typecheck per checkpoint, full npm test/build at final implementation checkpoint, native tests if affected. Regenerate/check docs:map after source/contracts change. No safety/encryption/integrity/recovery/recording/parity quarantine. Quote real results, journey status first, gaps honest. Independent design review for new architecture/security-sensitive design; independent release review/QA evidence never inferred.

## Commit rule
When activated, update STATE before each validated checkpoint commit and stopping. Lane A commits develop; lane-b only if explicitly assigned low-risk Lane B work. Subject ends with (Codex) or actual agent; report/log Agent, SHA, actual commands/output, screenshots, findings/deferrals. Never commit entry dirty files, switch/merge/rebase lanes or hand push/tag/publish.
