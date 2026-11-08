# Task (DRAFT - refresh and activate in Lane A only)

Status: draft
Id: R-release-1.8.20
Release: 1.8.20
Lane: A
Model: sonnet
Size: small
Owns: planning/reports/R-release-1.8.20.md only; runner-owned release result is read-only; relevant feature help and evidence; docs/MAP.md after source changes
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; active queues until authorized activation
Tests: runner release gates only after latest QA/prep done; no manual publication
Depends: prep-1.8.20
Output: final validated commit SHA(s), report and exact evidence paths
Kind: release
Version: 1.8.20

## Goal and scope
runner release. Kind: release; Version: 1.8.20. Runner alone invokes release-auto.ps1 -Version 1.8.20 after latest done QA and prep; agent never publishes/pushes/tags by hand. Copy actual release-result into report after runner execution. Preserve required Windows and Linux/macOS gates.

## Numbered checkpoints (bounded 1-3 hour work)
1. Audit current feature/contracts, earlier-layer completion and latest journey/benchmark evidence. Done when exact symbols/Owns, missing behavior, existing targeted test commands, fixture hashes and all applicable source lines are identified; do not redo verified work. A missing mandatory layer remains a named dependency, never a substitute engine.
2. Deliver this bounded slice. Done when: Report contains actual runner release result/artifact checksums and tested platform statuses, or truthful failure with no fabricated publication. Do not run release automation from this draft.
3. Verify and document. Done when required Tests output and real relevant harness screenshots are quoted/reviewed, per-feature help/tutorial and traceability are current, map regenerated/checked where applicable, STATE updated and validated checkpoint committed. Split a remainder into bounded follow-up before review/QA at activation if scope exceeds 3 hours; preserve all acceptance and keep unsafe unfinished controls hidden.

## Binding acceptance and execution contract
Read 00-overview.md and applicable full lines of source-acceptance.txt, current RULES/STATE, docs/MAP.md, module READMEs and security/project-state/media-access contracts before code. Refresh proposed Owns to exact live files at activation; no permission for unrelated changes. Pure shared logic has no Electron/Node/UI dependencies; renderer uses guarded bridge, main revalidates authority. Reuse CN-1..6, Library import/index/dedupe, jobs/journals, central operations/undo, CC-2/CC-4, DO-5a/Documents and AI layers; do not build a second implementation. Sources unchanged; preserve metadata and actual derived output plus recipe. No surprise Timeline insertion, destructive move or silent cross-profile import.
Protected content/derivatives/indexes/settings/jobs/backups never touch plaintext disk/shared cache; OS keyring secrets never enter extension, logs or projects. Lock/logout/profile-switch clears or revokes outstanding authority; hidden/decoy boundaries hold. Private Browsing needs explicit capture/clip action, no identifying URL/history persisted. External input is hostile, DRM/site rules respected. No silent uploads/cloud fallback, no weakening RH-2/RH-3. Linux insecure keyring backend refuses protected storage/secrets. Video-only never starts audio service; RT audio never waits for IPC/disk/locks/renderer; background jobs respect live/recording priority.
Existing versioned persistence preserves unknown fields, refuses newer formats safely and migrates atomically with encrypted pre-migration backup; retain recovery fallbacks. No new process/security policy/engine or production migration without recorded applicable owner approval; G-DATA/G-MIGRATE/G-MEDIA/G-GPU and G-CAPTURE/G-TEXT/G-DOCS remain separate. I04 reuses E03/E06-approved colour path, not a new transform engine; T03 integration/recovery/rollback mandatory. Temporary flags get docs/FLAGS owner and retirement criteria.
User-visible work includes current docs/help page, COVERAGE entry, real isolated app-harness screenshot and newly possible journey tutorial; name stages J2 planning/capture, J4/J5 ingest, J6/J7 research as applicable. Reuse UX components/tokens, consistent gestures/shortcuts/undo, logical CSS/i18n, accessible focus and error states; written reason plus QA for variants. Quick/Standard/Pro never discard or hide modified data. All windows/popups stay in display workArea and refit on metrics changes; never unsolicited fullscreen.
Acceptance covers Windows/macOS/Linux or explicitly records supported capability/platform gap, tested vs unverified; no untested claim. New dependencies/lists/models/media require exact licence evidence/notices under proprietary distribution policy; no GPL/AGPL bundling without reviewed owner agreement, LGPL dynamic/replaceable only. Licence-blocked feature retains interface, gets DEFERRED-FEATURES row (reason/unblock/owner need) and report mention, never vanishes. No purchase/account creation. Codec/encoder/FFmpeg changes update CODEC-LICENSING/notices and never change defaults without owner.
Run targeted tests and typecheck while working; full npm test/build once before final implementation commit; native checks if affected, safety tests never weakened/quarantined. Hardware/app checks through planning/hw.ps1 with isolated temp MONTAGE_USER_DATA/MM_DATA, never stable data. Quote actual output/counts/failures, inspect screenshot evidence; regenerate/check MAP after source/contracts. QA gates retain full obligations even after a split.
Commit rule: commit each validated checkpoint on develop with subject "1.8.20 <area>: <Id> ... (<Agent>)" after relevant checks; update STATE before every commit and stopping. Update HANDOFF/CHECKLIST at completed stage. Reports/log include Agent, journey status first, why/what, real output, screenshots, findings and deferred risks. Runner handles release, no hand push/tag/publish. This draft task author writes ignored planning only and creates no commit.
