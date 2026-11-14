# Task
Status: proposed
Model: sonnet
Agents: cursor
Id: CC1-readiness
Release: 1.6.17 (split R17a)
Requested: 2026-11-10 (PLAN-1.6.17-expand; manager places)
Lane: B
Size: small
Depends: PQ8-refresh; PLAN-capture-prototype complete; G-CAPTURE owner record for adoption
Owns: docs/adr/, docs/benchmarks/capture-decision.md, docs/architecture/, docs/FLAGS.md; narrow to audited symbols at activation
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL/libobs in proprietary builds; no purchases; no second capture pipeline; no I06/G-CAPTURE self-approval
Tests: npm run typecheck; review source-to-ADR/gate evidence ledger; no runtime pass implied; final full npm test and npm run build; native checks if affected
Start-NOW: yes
Cursor-suitable: yes
Architecture status: compatible work APPROVED IMPLEMENTATION; CC1 documents TARGET; E05 stays EXPERIMENT; I06 production writer/backend adoption is PRODUCTION MIGRATION behind scoped G-CAPTURE owner approval. No automatic migration.
Slice: R17a
CSV/inventory: see 00-INDEX.md coverage table
Preservation: refreshed from planning/roadmap/drafts/1.6.17/4106-CC1-readiness.md; every source-acceptance line remains acceptance; extend existing systems — never a second recorder/player/engine; E05 EXPERIMENT until G-CAPTURE

# Goal
CC-1 E05 I06. Refresh A MediaRecorder vs B WebCodecs/writer vs C native/FFmpeg evidence. Native adoption only if clear 4K60/pacing/reliability win over B plus all Windows torture tests. I06 PRODUCTION MIGRATION needs scoped owner gate; no decision means path B/Chromium fallback preparation, never implicit I06 approval. Writer/separate audio/recovery ship regardless.

## Checkpoints
1. Audit current code, contracts and dependency evidence; name exact files/test commands/fixture hashes. Done when missing behavior and source-acceptance lines are mapped, dependencies/gates confirmed or dependent slice waiting, and verified work is not repeated.
2. Deliver the smallest missing slice. Done when: ADR records measurements/fixture hashes, scoped owner decision or gated remainder, fallback/rollback, IPC/grants, DRM limits, 100/125/150/200% DPI and physical multi-monitor model. No new process/engine or libobs without applicable owner/licence review.
3. Verify/document/commit. Done when targeted and binding checks have real quoted output, measured acceptance evidence, current help/tutorial and actual screenshots, current map/STATE/report, and validated commit. Split before review if a checkpoint exceeds 3h without dropping any criterion; gated adoption remains explicitly blocked while independent compatible work completes.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse Library/jobs, unified Player, operations/undo, VOR/SA4, shared markers/presets/colour, thumbCrop/panelCrop/preview capture (extend only), existing encrypted stores, hardware.ts capability register — never a second capture pipeline, player, or DAW-thread recorder; never libobs/GPL without owner licensing review.
- Explicit action + OS permission only; unmistakable recording indicator + immediate Stop; no DRM bypass; protected inputs/derivatives/rolling buffers/frames/presets/metadata/logs never plaintext on disk or shared cache; Private Browsing stores no identifying URLs; lock revokes pixels/sources; D-005 refuse unsupported protected paths.
- RT audio thread never waits on IPC/disk/locks/renderer; video-only never starts audio service; F06 admission protects RT + recording; capture isolated from DAW RT thread.
- Architecture: E05 capture prototype remains EXPERIMENT (4099y0); I06 / production backend or writer adoption is PRODUCTION MIGRATION behind scoped G-CAPTURE owner record — path B + Chromium fallback never implies I06. Writer / separate continuously finalized audio / recovery ship regardless of backend. G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-TEXT/G-DOCS never self-approved. S1/S2/S3 + RH-1 apply.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec/FFmpeg build changes update CODEC-LICENSING/notices (never change defaults for licensing alone). Prefer GPU/OS encoders with software fallback.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial (HD-1/2). Platforms: Win/macOS/Linux or honest tested vs unverified. Serves J2/J3/J7 recording stages.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "1.6.17 Capture: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done. Core-only override: do **not** implement ST-9/ST-10, CP-4/5/6/8/10/11/13, CP-1/7/12, HDR here (Capture depth **1.8.17** / finer RELEASE-MAP rows).

## Source acceptance (preserved)
Read planning/roadmap/drafts/1.6.17/00-overview.md + source-acceptance.txt; every applicable requirement line is acceptance. Current RELEASE-MAP milestone **1.6.17 Capture engine core** (+ game capture, separate audio tracks, markers/save-last, profiles, quick trim, Mac/Linux parity, 4K60 budget) wins over historical numbering (3910–3999 / old 1.6.11/1.6.16 capture notes). Core-only override in PLAN-1.6.17 supersedes appended reconciliation when they conflict. Future/deferred features never implicitly approved. Narrow Owns to exact paths/symbols and targeted test filenames at activation.

## Preservation note
Release: 1.6.17. Draft numbers 4105–4149 preserved for traceability; per-slice gates cloned at activation (4149za… / 4149zw–zz if authorized split). No criterion removed. Companion tasks share common CC/LC/CP/G9 acceptance.
