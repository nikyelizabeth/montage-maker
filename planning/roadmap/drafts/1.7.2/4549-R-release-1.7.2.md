# Task (DRAFT - activation audit required)

Status: draft
Id: R-release-1.7.2
Release: 1.7.2
Lane: A
Model: sonnet
Size: medium
Owns: planning/reports/R-release-1.7.2.md, docs/HANDOFF.md, docs/CHECKLIST.md, docs/RELEASE-1.7.2.md, docs/HEALTH.md, docs/FLAKY.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated source, queues outside activated task
Tests: full commands in gate acceptance; npm run typecheck
Depends: prep-1.7.2
Agent: assigned at activation
Output: validated commit SHA(s) and evidence report
Kind: release
Version: 1.7.2

## Concrete gate acceptance
Done when: Runner alone executes release-auto.ps1 -Version 1.7.2 after activation reconciles version (or explicitly selected publish mode). Never edit/bypass runner/checks or hand publish/push/tag/install. Actual release-result must establish checks/artifacts, current QA and zero critical/high; copy result to report. Failures partial/blocked with verbatim output; no fabricated publication.

## Numbered checkpoints
1. Audit upstream completion. Done when dependencies, exact scope/version and comparison baseline have recorded evidence.
2. Execute all gate acceptance above. Done when actual output/artifacts establish every required result; failed checks get bounded fixes before next gate, never automatic waivers.
3. Record verdict and validated documentation. Done when journey status first, Agent, counts/failures/screenshots/artifacts/review/deferrals/SHA(s) are reported and STATE updated. Never infer owner gate approval.

## Binding shared acceptance
All applicable original lines in source-acceptance.txt are acceptance; current PLAN milestone overrides historical numbers, explicitly future/deferred work stays unscheduled. Read docs/MAP.md and each touched module README/contracts, security/project-state/media-access contracts, concept-model.md, derived-assets.md and ux-guidelines.md before changes. Refresh exact owned symbols/tests and latest benchmark gaps at activation; these paths are scope candidates, not broad refactor permission. Future implementation is Lane A; Lane B cannot implement security/native/migrations.
Reuse VOR/render-plan, shared colour/effects/compositing, crop editor, AI Enhance models, document/link model, Library/Player, keyring/crypto, jobs/resource tiers. No duplicate operation/engine. One project/multiple workspaces: switches preserve all tracks, clips, plugin states and exports/recordings. Image/video-only never starts audio service; RT never waits on IPC/disk/locks/renderer. Pure shared product logic, serializable contracts and asset ids/resolvers; platform-only services behind existing interfaces. Register new workers with diagnostics.
Sources never overwritten; derived results retain recipe AND actual output (source hashes/ids, operation/model/version/params/seed/licence). Shared Compare/Revert/Relink/Freeze-Unfreeze/Recreate where meaningful. Protected documents/catalog/ratings/history/versions/comments/thumbnails/smart sources/index/temp/backups/caches encrypted per profile, no plaintext disk/shared cache/equality oracle; lock clears access, hidden/decoy isolation. Private Browsing no identifying retention, Linux insecure keyring fails closed. Validate external input. No auto-upload; RH-3 explicit per-use consent/fail-closed protected processing, no web/cloud feature scheduled. No plugin execution on import. Diagnostics redact protected data.
No engine/store replacement, new security policy or production migration without scoped recorded owner G-DATA/G-MIGRATE/G-MEDIA/G-GPU and applicable G-TEXT/G-DOCS/G-CAPTURE gates. Absent approval keeps current implementation; continue independent compatible work. Target approval is never adoption approval. I04 depends E03/E06; T03 integration required. Still masks do not imply verified animated video tracking/propagation; offline/cached paint paths remain usable without GPU adoption. No 32K realtime/pipeline claim.
Shared UX components/tokens/commands/Inspector/selection/history; studio variant needs written reason plus consistency QA. Quick/Standard/Pro never hides data or changes content. Each visible feature ships real behavior help page in docs/help/image/<feature>.md (use task id if unnamed), COVERAGE entry, inspected real harness screenshots, tutorial for each newly possible stage. Include use/shortcuts/limits/troubleshooting, offline F1/context links and i18n/logical CSS. Tests cover Windows/macOS/Linux or honestly label exact gaps; no unverified platform/format/fidelity claims.
Proprietary distribution: no GPL/AGPL bundled/linked absent licence review AND owner agreement; LGPL only dynamically linked/user-replaceable with required terms/notices. Record third-party terms in DEPENDENCIES.md. Licence-blocked capability keeps interface and DEFERRED-FEATURES entry (feature/reason/unblocker/owner decision), report it explicitly. No purchases/signatures/accounts/reference installs. Codec/encoder/FFmpeg changes update CODEC-LICENSING and notices; defaults/build policy need owner decision. AI local/licence-checked/labelled, preview/undo; no new AI feature here. PSD/PSB fidelity, advanced typography/vector/HDR editing, retouch, live links and 16K/32K are their later milestones.
Tests use isolated TEMP MONTAGE_USER_DATA/MM_DATA, never stable checkout/data. Hardware/harness through planning/hw.ps1; target tests plus typecheck each checkpoint, full npm test/build once before final task commit; affected native checks via wrapper. No weakening/quarantine of encryption/security/integrity/recovery/recording/parity tests. Failed-then-passed tests tracked FLAKY.md. New flags get owner/purpose/retirement; no recovery fallback retired prematurely. Regenerate/check docs map after source/contracts change.
Commit rule: each validated checkpoint on develop; subject ends (<Agent>), update STATE before every commit/before stopping. Stage only owned work; include feature help/map/stage HANDOFF/CHECKLIST and task report bookkeeping as required after activation narrows ownership. Report journey status FIRST, Agent, actual command output/counts/failures, screenshots, independent review findings/deferred risks and SHA(s). Independent significant-risk review follows current gate, never infer approval. No inert controls called done. Runner only releases; no hand push/tag/publish.
