# Task (DRAFT - activation audit required)

Status: draft
Id: R-release-1.8.18
Release: 1.8.18
Kind: release
Version: 1.8.18
Lane: A
Model: sonnet
Size: medium
Owns: planning/reports/R-release-1.8.18.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; other queues
Tests: runner release checks; no manual publication
Depends: prep-1.8.18
Output: final validated commit SHA(s) or runner release-result, report with actual evidence
Journey: J2 stages2/3/8, J7 stages2/3, J4 delivery; regression protection for all available journeys

## Goal
Runner-only release: execute the existing release-auto.ps1 workflow for Version 1.8.18. Agent does not publish, push, tag or edit release automation.

## Numbered checkpoints
1. Refresh activated task against current release map, source-acceptance.txt and prior release/QA evidence. Done when scope, exact files/commands and prerequisite reports are recorded; draft numbering never promotes itself.
2. Complete gate. Done when: Runner release-result is copied to planning/reports/R-release-1.8.18.md with exact artifact/QA status. No unresolved critical/high security/data-loss/rendering/recording/plugin issue; Windows gated and Linux/macOS CI tests plus launch smoke checked before their uploads. Failure remains failure; no manual bypass.
3. Report and checkpoint. Done when journey results come first, commands/counts/verbatim failures, screenshots, platform tested/unverified status, findings and final SHA(s) are recorded. Result done only with gate acceptance actually satisfied; update STATE before stopping.

## Mandatory release evidence
Preserve the QA evidence requirements above in source-acceptance.txt and the activated QA task. No release proceeds solely because a draft or report exists.

## Binding acceptance and execution
Read docs/MAP.md and the README/contracts of each touched module before edits; narrow Owns to audited files/symbols. Preserve functions and existing compositing X1-X5, project state/media access/security brokers. Follow current timing/rendering/ux-guidelines contracts, reuse jobs, operations/undo, shared components/tokens and model/cache services. Each checkpoint is at most 1-3h; split further before implementation if necessary without losing acceptance.

All applicable requirements in source-acceptance.txt are binding; milestone names/current release map override historical versions. Windows/macOS/Linux must compile and pass applicable tests or record an honest platform gap. Protected frames, OCR, identities, tracks, masks, reports, derivatives, caches, backups and logs never reach plaintext disk or shared caches; isolate profiles/hidden/decoy state, revoke work on lock. No cloud detection, purchases, keys in workers/logs or DRM bypass. New model weights/runtime/code licences are separate; no GPL/AGPL product bundling without review and owner agreement, LGPL only dynamic/replaceable with obligations. Unshippable feature is DEFERRED with interface retained and planning/roadmap/DEFERRED-FEATURES.md entry (reason, unblock, owner decision), not silently deleted. Any codec/FFmpeg change updates docs/CODEC-LICENSING.md and notices; defaults unchanged without owner.

Same project across studios: switching never alters content, stops recording or interrupts export. Video-only never starts audio service; RT callback never waits on IPC/disk/locks. Persisted additions obey formatVersion/writer version, unknown-field retention, newer-version refusal, encrypted atomic backup/migration/restore rules. Derived assets retain actual outputs plus source/hash/model/version/parameters/seed/licence recipe, invalidation and Compare/Revert/Relink/Recreate where meaningful. Main revalidates every untrusted input and review state. Ordinary undoable operations, explicit preview/apply, no fake controls.

No new process/engine/store or production replacement without recorded applicable G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-CAPTURE/G-TEXT/G-DOCS approval. Missing approval leaves current system active; independent compatible work continues. I04 reuses approved colour transforms, never authorizes a replacement; T03 accompanies every affected slice. Temporary flags have docs/FLAGS.md owner/purpose/retirement; recovery fallbacks stay.

Every visible feature ships current help/COVERAGE and real isolated app-harness screenshots; newly possible journey stages ship truthful tutorials. Follow UX consistency, accessibility/keyboard/list alternative, i18n/logical CSS and Quick/Standard/Pro content-preservation rules; studio variant requires written reason. Label tested vs unverified; never invent passes or benchmark scores.

Commit rule: after relevant tests pass, commit each validated checkpoint on develop with "<release> <area>: <Id> ... (<Agent>)"; update STATE before each commit and before stopping. Full npm test and npm run build before last task checkpoint; affected native checks through hardware wrapper. Regenerate/check docs:map after source/contract changes. Quote real outputs, screenshot paths, accepted review findings/deferred risks, journey status first, Agent and final SHA(s) in report. Never quarantine encryption, security, integrity, recovery, recording or parity tests. Never edit main/stable checkout/data, runner/release scripts, hand publish/push/tag; runner alone releases.

