# Task (DRAFT - Lane A activation refresh required)

Status: draft
Id: EX13-W2-aspect-switch
Release: 1.8.13 (milestone; resolve unpublished version/split at activation)
Lane: A
Model: haiku
Size: small
Owns: src/shared/montage/, src/shared/oplayer/, src/renderer/src/store/, src/renderer/src/components/Framing.tsx, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts and locks, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted tests identified in checkpoint 1; full npm test and npm run build before final task commit; Old fixture save/reopen and undo restore exact content; same-time Preview/export pixel difference recorded for landscape, vertical and custom
Depends: delivery-audit
Agent: assigned at activation
Output: validated commit SHA(s), report with Agent and exact evidence

## Goal and acceptance
Slice: A. Source coverage: W2 SF-6.
Journey: J4 deliverables/QC/archive, J1 export/reopen, J2 publish, J3 compliant audio/chapters, J5 private batch output where relevant; player work supports independent review/listening. Maintenance/gates protect those stages.

Whole project 16:9, 9:16, 1:1, 4:5/custom with automatic reframing using existing geometry/subject heuristics and approved smart reframe; layout recomputed, text in safe areas, preview before apply and one undo. Reuse linked variations.

## Numbered checkpoints (1-3 hours each)
1. Audit exact symbols/contracts and prior verified work. Done when precise ownership, source requirements, missing behavior, fixture expectations, existing test commands and resolved dependencies are in STATE/report; never redo verified work or fake absent dependencies.
2. Implement the bounded missing behavior above. Done when feature fixture and failure cases meet every goal criterion. If audit finds more than 3h, split into bounded numbered activated tasks before review/QA without losing acceptance; partial controls stay hidden.
3. Validate and document. Done when: Old fixture save/reopen and undo restore exact content; same-time Preview/export pixel difference recorded for landscape, vertical and custom. Quote actual output, inspect real harness screenshots where relevant, update help/tutorial/COVERAGE, regenerate/check docs:map after source/contracts change, commit validated work under the rule below.

## Binding shared acceptance
Read docs/MAP.md and touched module README/contracts before implementation; narrow ownership to exact files at activation. Reuse central project state, operations/undo, media authorization, jobs/activity centre, scheduler, render plan, timebase, colour/layout/TextSpec and shared components. Never bypass central security. Current engine/data stays authoritative without scoped owner G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-CAPTURE/G-TEXT/G-DOCS approval as applicable; flags are not approval.
Protected content/derived outputs/cache/analysis/job/report metadata never plaintext on disk/shared cache. Respect locked/hidden/decoy profiles; keyring tokens never logs/projects, Linux basic_text refuses secrets. No RT IPC/disk/locks; video-only never starts audio. Sources and actual nondeterministic derived outputs plus recipes retained; versioned atomic saves/backups/newer refusal/unknown-field preservation; Private Browsing no identifying history. Keep recovery fallbacks.
All applicable source-acceptance.txt lines are acceptance; explicitly future scope stays future. Proprietary-safe licences: no GPL/AGPL product code without review and owner agreement, LGPL dynamic/replaceable only; record DEPENDENCIES/notices. Codec/encoder/FFmpeg changes update CODEC-LICENSING; no licensing-driven defaults/build change without owner. No purchase/sign/install/account creation. Licence/gate-blocked feature is DEFERRED: keep interface, record feature/reason/unblock/owner decision in DEFERRED-FEATURES and report; never silently drop.
New/changed visible behavior ships current docs/help page, COVERAGE entry, real inspected app-harness screenshots and truthful tutorial for each newly possible journey stage. Follow ux-guidelines/shared tokens/components, command/shortcut/undo consistency and accessibility; studio variant requires written reason. Quick/Standard/Pro never hide data or change content. Localized strings/logical CSS; Windows/macOS/Linux tests/support labelled measured vs unverified. No regression of passing journeys. No fabricated test/benchmark claims or quarantining encryption, integrity, recovery, recording, security or parity tests.
Commit rule: activated Lane A/develop only, validated checkpoints committed after relevant checks with `<release> <area>: <Id> ... (Codex)` (or actual agent suffix); STATE updated before each commit/stopping, actual output/Agent and accepted/deferred findings in report/log; HANDOFF/CHECKLIST for completed stage. Full npm test and npm run build before final task commit, native checks when affected; preserved original may require more. Hardware/app work via planning/hw.ps1. Only runner releases. Ignored DRAFT planning output itself is not committed.

## Preserved original (verbatim)
Preservation: planning/queue-hold/1030-9h02-W2-aspect-switch.md retained in full. Historical routing/commit subjects resolve to current activated slice prep and current rules; all acceptance including extra test runs remains binding.

# Task

Status: queued
Model: sonnet
Id: W2-aspect-switch

## Goal: Project aspect-ratio switch (owner request 2026-11-03 16:17, for 1.6.36)
Switch the whole project between 16:9, 9:16, 1:1, 4:5 (and custom) with automatic reframing: layouts recomputed, framing kept on the subject (use existing framing/face-free centre heuristics), texts repositioned within safe areas; one undo step; preview before applying.

- Commit: `Projects: aspect-ratio switch with reframing`.
- Release note goes into planning/queue/1070-9hy-prep-1.6.36.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
