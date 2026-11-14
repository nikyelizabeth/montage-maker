# Task
Status: proposed
Model: sonnet
Agents: claude
Id: GC1-game-capture
Release: 1.6.17 (split R17e)
Requested: 2026-11-10 (PLAN-1.6.17-expand; manager places)
Lane: A
Size: medium
Depends: CC1-readiness; LC-start-stop; F06-admission; scoped G-CAPTURE approval if adopting native WGC/SCKit/PipeWire adapter
Owns: audited game-capture adapter via OS desktop-duplication / graphics-capture APIs only; shared capture-source registration; tests; docs/help/capture/game-capture.md; narrow at activation
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL/libobs in proprietary builds; no purchases; no second capture pipeline; no I06/G-CAPTURE self-approval
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/capture-GC1-game-capture.test.ts (create or map at checkpoint 1); full npm test + build before final; native if affected
Start-NOW: no
Cursor-suitable: no
Architecture status: APPROVED IMPLEMENTATION (compatible adapter); native adoption PRODUCTION MIGRATION behind G-CAPTURE; no injection
Slice: R17e
CSV/inventory: see 00-INDEX.md coverage table
Preservation: Owner 2026-11-07 GC-1 (ADDENDUM-IMAGE-GAPS): Windows Graphics Capture, ScreenCaptureKit, PipeWire; no injection hooks; no GPL. Distinct from deferred CP-11 gameplay-mode extras (Capture depth 1.8.17). Reused by Live Studio later.

# Goal
GC-1 game capture: high-fps low-overhead full-screen/borderless game capture through OS desktop-duplication/graphics-capture APIs only (no process injection/hooking — anti-cheat safe); encoder session budget respected; overlay-free; platforms labelled tested vs unverified. No libobs/GPL.

## Checkpoints
1. Audit existing source model + Windows/macOS/Linux OS capture APIs available without injection; map encoder session budget + F06 admission. Done when extend-vs-new-adapter decision + licence (no GPL) recorded.
2. Implement thin OS-API game-capture source (Win WGC first; macOS/Linux labelled). Done when start/stop/indicator/permission revoke/disconnect handled; no hooks; torture fixtures for kill/disconnect; protected content never captured without confirmation.
3. Help/shots + Live reuse note. Done when typecheck; focused + recording-safety tests; build; actual output quoted; unverified platforms labelled.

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
