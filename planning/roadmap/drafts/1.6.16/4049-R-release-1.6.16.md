# Task (DRAFT - Lane A refresh required)

Status: draft
Kind: release
Version: 1.6.16
Id: R-release-1.6.16
Release: 1.6.16
Lane: A
Model: sonnet
Size: small
Owns: runner-generated release result/report only; no hand edits to release scripts
Must-not-touch: stable checkout/data, native RT/security policy, runner/release scripts, unrelated modules, queues outside activated task
Tests: Runner release-auto gates only; record actual script output, no synthetic pass
Depends: prep-1.6.16 done; QA-1.6.16 done with no critical/high open
Output: validated commit SHA(s), actual verification output, report and screenshot paths where relevant

## Goal and acceptance
Runner-only automated release. Kind: release. Version: 1.6.16. This file does not authorize an agent to publish by hand.

## Numbered checkpoints (bounded 1-3h each)
1. Validate recorded prep/QA result and unresolved findings. Done when correct version/commit and safe artifact/platform scope confirmed; gate failure blocks release.
2. Runner executes release-auto.ps1 -Version 1.6.16 using authoritative release machinery. Done when actual output/result available; an agent never substitutes manual build/push/tag/publish or edits automation.
3. Copy planning/release-result.md to planning/reports/R-release-1.6.16.md, record artifact/update/rollback evidence and Agent. Done when actual release outcome is reported honestly, failure keeps gate closed.

## Binding acceptance and execution rules
Read 00-overview.md, source-acceptance.txt (applicable source lines are acceptance), docs/MAP.md and touched module READMEs before edits. Narrow Owns to audited files/symbols at activation. Preserve functions; reuse existing layer/overlay/background, op-layer commands, VOR, shared automation/timebase, Inspector, Library, Player, jobs and preset families. No parallel studio implementation. Main owns security and media access; pure shared code never imports UI/main. Run docs:map and docs:map:check after source/contract changes.
APPROVED IMPLEMENTATION only: compatible reversible extensions on current preview/FFmpeg paths. E04 remains EXPERIMENT in the existing prototype programme; I05 is PRODUCTION MIGRATION, NOT activated here without scope-specific G-GPU owner approval. I04 uses completed E03/E06 colour work from 1.6.14/1.6.15; do not replace that engine. G-DATA/G-MIGRATE/G-MEDIA and capture/text/document gates remain separate. No new engine/process/security policy or automatic gate approval. Existing renderer remains operational indefinitely if no adoption decision exists.
One project, multiple nondestructive workspaces. Stable ids, explicit coordinate/time units, integer/rational conversions through existing timebase, premultiplied alpha and declared working/display/output colour spaces. Layer/effect ordering is explicit. All edits validated, previewable and one undo action; no source overwrite. Keep actual derived outputs plus recipes/provenance/licences (nondeterministic output cannot be recreated by recipe alone). PQ-2/EN-3 versioning, unknown-field retention, safe newer-format refusal, atomic verified writes/pre-migration backups and restore apply; no store migration disguised as a feature flag.
Protected originals AND masks/proxies/analysis/derivatives/presets/backups/metadata never persist plaintext or enter shared caches. Reuse existing private encrypted storage; if a backend cannot honor this, refuse that protected operation clearly, preserve data and track the blocker. S1 per-profile key domains/no cross-profile equality oracle; S2 retained actual output; S3 realistic large/protected/hidden/decoy/old/incomplete-recording kill/restore/rollback fixtures. Lock/profile switch cancels stale access and clears previews. Logs exclude keys, paths, names/media and Private Browsing history. D-005 requires path-specific evidence, not a waiver.
Video-only never starts audio service. RT audio never waits on IPC/disk/locks/renderer or allocates. Existing recording Stop remains immediate; switching views never disrupts recording/plugin state/export. CPU/integrated/no-GPU compatibility and explicit capability/fallback/cost/RoI/halo declarations; offline/cached RGBA paths where needed, encrypted for protected profiles. No 16K/32K or real-time capability claims without measurement.
UX-1/2/SP-2 shared components/tokens, gestures, shortcuts, undo names, selection and Inspector; written reason plus consistency QA for studio variants. Quick/Standard/Pro never changes content or hides modified data. Accessible keyboard/list alternatives, focus/typing and reduced motion; new strings use existing i18n and logical CSS. Each user-visible feature ships truthful docs/help/video/<feature>.md, F1/search link, COVERAGE entry and real app-harness screenshots inspected; newly possible journey stages ship tutorials with real fixtures. Support tasks supplement, never defer feature documentation until after a feature is called done.
Windows/macOS/Linux build/test acceptance; record tested/untested hardware honestly. Harness/native/GPU work through planning/hw.ps1 with isolated TEMP MONTAGE_USER_DATA/MM_DATA only. Visual changes compare same actual preview/export frame and affected ROI (not whole-frame mean alone), report pixel differences and operation-specific EN-8 tolerances with CPU/integrated/available GPU references. Preserve existing ARCH-3 mean<3 gate; no threshold weakening. Never quarantine safety, security, integrity, encryption, recovery, recording or parity tests. Licence-clean fixtures only; no installs/accounts/purchases; any codec/encoder/FFmpeg build change updates CODEC-LICENSING and notices, never switches defaults for licensing.
Commit rule: validated checkpoints on develop, message '<release> <area>: <Id> ... (<Agent>)'; update STATE before each commit and stopping, HANDOFF/CHECKLIST for completed stage steps, report Agent, actual counts/verbatim failures, screenshots, review findings and risks. Never leave verified finished product work uncommitted. No master/tags/stable checkout/data changes, hand push/tag/publish, runner edits or unrelated refactor. Runner performs R-release only. Planning drafts themselves are ignored and not committed.
