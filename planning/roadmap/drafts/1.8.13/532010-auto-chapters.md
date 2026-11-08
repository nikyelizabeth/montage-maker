# Task (DRAFT - Lane A activation refresh required)

Status: draft
Id: EX13-auto-chapters
Release: 1.8.13 (milestone; resolve unpublished version/split at activation)
Lane: A
Model: sonnet
Size: medium
Owns: src/shared/montage/markers.ts, src/main/ analysis adapters, src/renderer/src/components/MarkersPanel.tsx, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts and locks, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted tests identified in checkpoint 1; full npm test and npm run build before final task commit; Known switch/pause/transcript fixture yields ordered bounded proposals; undo/save/reopen and encrypted analysis; unsupported metadata labelled
Depends: O2-chapters; prior capture metadata/transcript foundations verified
Agent: assigned at activation
Output: validated commit SHA(s), report with Agent and exact evidence

## Goal and acceptance
Slice: A. Source coverage: CP-12 SF-6.
Journey: J4 deliverables/QC/archive, J1 export/reopen, J2 publish, J3 compliant audio/chapters, J5 private batch output where relevant; player work supports independent review/listening. Maintenance/gates protect those stages.

Explicit action proposes chapters from recorded window/app switches, markers, long pauses and transcript; review/edit before insertion, one undo; same chapter model feeds CX-2. No new capture engine or surveillance; no unnecessary URLs/app history, especially Private Browsing.

## Numbered checkpoints (1-3 hours each)
1. Audit exact symbols/contracts and prior verified work. Done when precise ownership, source requirements, missing behavior, fixture expectations, existing test commands and resolved dependencies are in STATE/report; never redo verified work or fake absent dependencies.
2. Implement the bounded missing behavior above. Done when feature fixture and failure cases meet every goal criterion. If audit finds more than 3h, split into bounded numbered activated tasks before review/QA without losing acceptance; partial controls stay hidden.
3. Validate and document. Done when: Known switch/pause/transcript fixture yields ordered bounded proposals; undo/save/reopen and encrypted analysis; unsupported metadata labelled. Quote actual output, inspect real harness screenshots where relevant, update help/tutorial/COVERAGE, regenerate/check docs:map after source/contracts change, commit validated work under the rule below.

## Binding shared acceptance
Read docs/MAP.md and touched module README/contracts before implementation; narrow ownership to exact files at activation. Reuse central project state, operations/undo, media authorization, jobs/activity centre, scheduler, render plan, timebase, colour/layout/TextSpec and shared components. Never bypass central security. Current engine/data stays authoritative without scoped owner G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-CAPTURE/G-TEXT/G-DOCS approval as applicable; flags are not approval.
Protected content/derived outputs/cache/analysis/job/report metadata never plaintext on disk/shared cache. Respect locked/hidden/decoy profiles; keyring tokens never logs/projects, Linux basic_text refuses secrets. No RT IPC/disk/locks; video-only never starts audio. Sources and actual nondeterministic derived outputs plus recipes retained; versioned atomic saves/backups/newer refusal/unknown-field preservation; Private Browsing no identifying history. Keep recovery fallbacks.
All applicable source-acceptance.txt lines are acceptance; explicitly future scope stays future. Proprietary-safe licences: no GPL/AGPL product code without review and owner agreement, LGPL dynamic/replaceable only; record DEPENDENCIES/notices. Codec/encoder/FFmpeg changes update CODEC-LICENSING; no licensing-driven defaults/build change without owner. No purchase/sign/install/account creation. Licence/gate-blocked feature is DEFERRED: keep interface, record feature/reason/unblock/owner decision in DEFERRED-FEATURES and report; never silently drop.
New/changed visible behavior ships current docs/help page, COVERAGE entry, real inspected app-harness screenshots and truthful tutorial for each newly possible journey stage. Follow ux-guidelines/shared tokens/components, command/shortcut/undo consistency and accessibility; studio variant requires written reason. Quick/Standard/Pro never hide data or change content. Localized strings/logical CSS; Windows/macOS/Linux tests/support labelled measured vs unverified. No regression of passing journeys. No fabricated test/benchmark claims or quarantining encryption, integrity, recovery, recording, security or parity tests.
Commit rule: activated Lane A/develop only, validated checkpoints committed after relevant checks with `<release> <area>: <Id> ... (Codex)` (or actual agent suffix); STATE updated before each commit/stopping, actual output/Agent and accepted/deferred findings in report/log; HANDOFF/CHECKLIST for completed stage. Full npm test and npm run build before final task commit, native checks when affected; preserved original may require more. Hardware/app work via planning/hw.ps1. Only runner releases. Ignored DRAFT planning output itself is not committed.
