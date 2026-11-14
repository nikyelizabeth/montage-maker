# Task
Status: proposed
Model: haiku
Agents: claude
Id: UX7-navigation
Release: 1.6.17 (split R17a)
Requested: 2026-11-10 (PLAN-1.6.17-expand; manager places)
Lane: A
Size: small
Depends: CC1-source-contract; 1.6.12 UX2/UX3; 1.6.13 command search; 1.6.16 foundations
Owns: src/renderer/src/ workspace navigation, src/shared/ nav contracts, docs/help/capture/, test/ nav tests, test/capture-UX7-navigation.test.ts; narrow to audited symbols at activation
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL/libobs in proprietary builds; no purchases; no second capture pipeline; no I06/G-CAPTURE self-approval
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/capture-UX7-navigation.test.ts (planned feature test: create or map to the existing equivalent at checkpoint 1; not claimed present today); final full npm test and npm run build; native checks if affected
Start-NOW: no
Cursor-suitable: no
Architecture status: compatible work APPROVED IMPLEMENTATION; CC1 documents TARGET; E05 stays EXPERIMENT; I06 production writer/backend adoption is PRODUCTION MIGRATION behind scoped G-CAPTURE owner approval. No automatic migration.
Slice: R17a
CSV/inventory: see 00-INDEX.md coverage table
Preservation: refreshed from planning/roadmap/drafts/1.6.17/4109-UX7-navigation.md; every source-acceptance line remains acceptance; extend existing systems — never a second recorder/player/engine; E05 EXPERIMENT until G-CAPTURE

# Goal
UX-6 UX-7. Audit/add missing seven-studio switcher/project navigator/Capture entry using existing workspace system. Quick essential, Standard default, Pro all supported controls, modified Pro settings visible in Quick. Unsupported studios labelled unavailable.

## Checkpoints
1. Audit current code, contracts and dependency evidence; name exact files/test commands/fixture hashes. Done when missing behavior and source-acceptance lines are mapped, dependencies/gates confirmed or dependent slice waiting, and verified work is not repeated.
2. Deliver the smallest missing slice. Done when: Real harness switches Capture/Video/Music/Combined without project mutation or recording/plugin/export interruption; independent layouts reopen; command search works at every level.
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
