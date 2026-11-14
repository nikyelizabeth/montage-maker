# Task
Status: proposed
Model: haiku
Agents: cursor
Id: CAP-coverage
Release: 1.6.17 (split R17f)
Requested: 2026-11-10 (PLAN-1.6.17-expand; manager places)
Lane: B
Size: small
Depends: all R17 feature Ids for activated slice
Owns: docs/help/COVERAGE.md rows for capture features (NEW rows / proposal if file contended); narrow at activation
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL/libobs in proprietary builds; no purchases; no second capture pipeline; no I06/G-CAPTURE self-approval
Tests: coverage script if present
Start-NOW: no
Cursor-suitable: yes
Architecture status: APPROVED IMPLEMENTATION
Slice: R17f
CSV/inventory: see 00-INDEX.md coverage table
Preservation: new hygiene/gap task for PLAN-1.6.17-expand; criteria from addenda / FOUNDATIONS / SPEED; extend existing systems only

# Goal
Ensure COVERAGE.md lists every user-visible 1.6.17 capture help page before QA.

## Checkpoints
1. Diff help pages vs inventory CC/LC/CP/G9/GC-1/SW-7. Done when gaps listed.
2. Fill COVERAGE rows (or proposal for owning lane if docs contended). Done when 100% of shipped surfaces listed.
3. QA blocks on missing coverage. Done when QA task references this Id.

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
