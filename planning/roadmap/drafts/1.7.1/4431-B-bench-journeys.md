# Task (DRAFT - Lane A refresh required)

Status: draft
Id: B-bench-journeys
Release: 1.7.1
Lane: A
Model: sonnet
Size: small
Owns: planning/app/checks/ (Live journeys/soak only), docs/journeys/, docs/benchmarks/real-world/, docs/HEALTH.md, docs/roadmap/live-broadcast-traceability.md, planning/reports/B-bench-journeys.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; focused feature tests selected in checkpoint 1; full npm test and npm run build at final checkpoint; native/RT checks if affected
Depends: B-record-continuity, B-adaptive-bitrate, B-backup-ingest, B-colour-parity, B-chat-overlay, B-schedule-panel, B-markers, B-private-test
Output: final validated commit SHA(s) and report

## Goal and acceptance
T03 J2 stage 5 and J7 live class+recording: real save/close/reopen/hash checks; local two-hour stream simulation, source/network failover, scene/curtain/Stop and independent local recording. Compare latest same-studio QB baseline with fixed licence-clean fixtures; OBS comparison only if isolated installed/licensed reference available.

## Numbered checkpoints (each at most 1-3h)
1. Audit this slice against completed predecessors/contracts and source ledger. Done when exact symbols, runnable focused test commands, missing acceptance and prerequisite evidence are recorded; already verified implementation is reused. Split a larger missing slice before implementation.
2. Complete only this bounded acceptance. Done when: npm run journeys plus Live harness/soak measure completion/time/workarounds/dropped frames/xruns/CPU/GPU/RAM/quality and hashed recovery; regression blocks. No post-stream package claim (future Live integration). Physical two-camera/card/mic-sync/multi-monitor and real provider checklist separate, untested until run.
3. Verify and document the finished slice. Done when real required outputs are quoted, feature help/tutorial/screenshots and traceability reflect actual behavior, applicable map/native/platform checks complete, STATE updated and validated checkpoint committed. Missing product/security checks keep result partial, never fabricated pass.

## Binding shared acceptance and execution rules
Read 00-overview.md, source-acceptance.txt and the full applicable inventory rows in inventory-acceptance.csv; source acceptance is binding, historical numbers resolved by current milestone. Refresh exact Owns symbols/tests against completed predecessor reports before activation; broad draft directory scopes are not permission for unrelated edits. Each checkpoint is at most 1-3h; split oversized remaining work before REVIEW without dropping criteria. This is a DRAFT, not a runnable queue task.

Read docs/MAP.md and touched module README/contracts, security/project-state/media-access/lifecycle/timing/recording contracts before code. One project, multiple workspaces, no content loss or service interruption on switch. Reuse capture sources, approved Live hidden-renderer engine, writer/recovery/guard, shader/layout maths, central key/credential broker/redactUrl, Library, jobs, scheduler, operation/undo, TextSpec and shared colour transforms. No libobs or OBS plugin execution. Pure product models stay Electron/Node-free; typed versioned IPC uses capability/asset ids and main reauthorization, never raw handles/secret URLs. Only live-safe VOR ops; CPU core path and measured hardware tiers/limits; real-time 32K never claimed.

Live output/recording cannot block the DAW: only bounded nonblocking tap/drop-on-full; no network/encode/IPC/disk/locks/allocations in RT callback. Video-only never starts audio service. Main is sole security authority. Keys/tokens only in secure OS store, not renderer/projects/logs/process arguments. Protected media/derivatives/metadata/settings/indexes/schedules/backup stay encrypted per profile; no shared plaintext cache, cross-profile equality oracle or hidden/decoy leak. Guard protected sources, require explicit permission/action, preserve immediate Stop. Private Browsing retains no identifying history/backup/URL; use Private Browsing/Private window wording.

Existing atomic/versioned backup/newer-refusal contracts apply to persisted changes; preserve unknown fields and opaque state; retain originals, actual derived outputs AND recipes. S1 keyed per-profile domains, S2 nondeterministic output retained, S3 realistic protected/hidden/decoy/large/incomplete-recording kill/restore fixtures. Owner-scoped G-CAPTURE/G-TEXT/G-DOCS/G-DATA/G-MIGRATE/G-MEDIA/G-GPU remain prerequisites to applicable adoption; no new process/engine, production replacement or security policy inferred from this roadmap. Keep existing engine and independent work if approval absent; do not re-request ordinary feature approval. Register new process/workers with PQ-1 diagnostics, capped redacted local logs, no automatic uploads.

Licence-sensitive adapters/encoders/API SDKs: proprietary-compatible distribution, no unapproved GPL/AGPL; LGPL only dynamically linked and replaceable with terms/notices. No purchase/sign/install/account creation/legal conclusion. Record docs/DEPENDENCIES.md; codec/library/FFmpeg-build changes also update CODEC-LICENSING.md and notices; no export-default or build change without owner decision. Unshippable feature is DEFERRED with preserved interface plus feature/reason/unblock/owner decision in planning/roadmap/DEFERRED-FEATURES.md and report. Cloud/web work not scheduled; RH-3 modes never mislabeled, protected transmission requires explicit permitted per-use consent and guard, never a security bypass for public streaming.

UI: docs/spec/ux-guidelines.md and shared tokens/components/concept model; any variant has written reason and consistency QA. Same gestures, commands, focus, undo names and shared clock; Quick/Standard/Pro switch never hides data or changes content. All exposed features ship current docs/help/live/<feature>.md, COVERAGE entry, real app-harness screenshots, offline F1/?/search, and truthful tutorial for newly possible journey stages. New strings use existing PQ-3 layer/logical CSS. J2 stage5 and J7 live class+recording are served; infrastructure protects all previously passing journeys. No inert/mock feature marked done.

Windows/macOS/Linux: automated build/test and launch evidence per target; Linux insecure basic_text refuses saved secrets/protected work, macOS unsigned beta/update limits honest. Label hardware/provider/platform tests tested/unverified; no unavailable device/platform support claim. Automated local ingest/synthetic/fault tests are separate from camera/card/mic/multi-monitor/real-provider checklist. Only separately authorized safe endpoints for external tests; nothing sent/posted automatically.

Checks: npm run typecheck and focused node --import ./test/ts-hooks.mjs --test test/<audited-file>.test.ts while working; full npm test and npm run build before final checkpoint, npm run test:native for native/audio changes. Hardware/native/RT/harness via planning/hw.ps1; use isolated TEMP MONTAGE_USER_DATA/MM_DATA. After source/contract edits npm run docs:map and npm run docs:map:check. Quote actual output/failures; cannot run means partial/untested. Never quarantine encryption, integrity, recovery, recording-safety or preview/export parity tests.

Commit rule: after relevant checks pass, commit validated checkpoint on develop with git-log-style subject ending (<Agent>); update STATE before each commit/before stopping. Report Agent, journey status first, actual tests/counts/failures, screenshots, commits, accepted findings/deferred risks and follow-ups; update checklist/handoff when stage completes. Runner alone publishes/pushes/tags/releases; stable checkout/data and runner/queue-control scripts remain untouchable.
