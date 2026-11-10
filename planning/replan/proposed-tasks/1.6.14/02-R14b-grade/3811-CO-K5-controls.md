# Task
Status: proposed
Model: haiku
Agents: claude
Id: CO-K5-controls
Release: 1.6.14 (split R14b)
Requested: 2026-11-10 (PLAN-1.6.14-expand; manager places)
Lane: A
Size: small
Depends: CO-model
Owns: src/renderer/src/components/, src/renderer/src/store/, test/, docs/help/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL in proprietary builds; no purchases; stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted feature tests; full npm test and npm run build at final checkpoint; affected native checks; stronger source obligations preserved
Start-NOW: no
Cursor-suitable: no
Architecture status: APPROVED IMPLEMENTATION
Slice: R14b
CSV/inventory: see 00-INDEX.md coverage table
Preservation: refreshed from planning/roadmap/drafts/1.6.14/3811-CO-K5-controls.md; every source-acceptance line remains acceptance; extend existing VOR/colour-policy/HDR/pasteAttributes/HEIC — never a second colour engine

# Goal
Expose exposure, contrast, highlights/shadows, whites/blacks, temperature/tint, saturation/vibrance for clip/panel/scene/project; reset each/all; split before/after.

## Checkpoints
1. Audit current code/contracts and acceptance sources. Done when exact missing symbols, bounded ownership, prerequisite reports, fixtures and test commands are recorded without repeating verified work.
2. Complete the smallest compatible slice. Done when: Harness tests all scopes/reset/undo/save-close-reopen; keyboard/mixed values/detached Inspector; Quick/Standard/Pro preserve content; screenshots inspected. Split further before review if work exceeds three hours; retain all remaining criteria and keep partial controls hidden.
3. Verify/document. Done when actual targeted/typecheck and final task test/build output are quoted, required harness screenshots inspected, help/tutorial/traceability current, map checked when applicable, and validated checkpoints committed.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse VOR (shared/vor), colour policy (shared/colour/policy.ts), HDR stack (main/hdr.ts), Paste Attributes (pasteAttributes.ts), HEIC path (main/images.ts), effect scopes/filters — never a second colour engine/registry/importer.
- No protected plaintext on disk/shared cache; LUT/profile/RAW caches encrypted per profile; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; Lensfun LGPL-3 dynamic+replaceable only + CC BY-SA attribution for DB; no purchases; codec/library changes update CODEC-LICENSING/notices; no export-default switch.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "1.6.14 <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done. No production G-GPU/G-MEDIA/G-DATA/G-MIGRATE without recorded owner/manager gate. E03 remains EXPERIMENT; E06 prerequisite not waived for CO-model/viewer where draft Depends require it.
- S1/S2/S3 + RH-1 apply; HDR_PREVIEW_ALLOWED stays false until measured; extend existing hdr/vor/pasteAttributes tests — never quarantine parity/security.

## Source acceptance (preserved)
Read planning/roadmap/drafts/1.6.14/00-overview.md + source-acceptance.txt; every applicable requirement line is acceptance. Current RELEASE-MAP milestone **1.6.14 Shared colour model** wins over historical 1.6.17/1.6.18 colour version numbers. Future/deferred features never implicitly approved. Preserve every criterion from embedded original K5/K6/C1/C2/C3/C4 queue-hold texts (companion slices share common criteria). Narrow Owns to exact paths/symbols and targeted test filenames at activation.

## Preservation: original acceptance (verbatim)
Release: 1.6.14 overrides historical numbers. Historical prep destinations resolve to3848; no criterion removed. Companion tasks provide shared implementation.

# Task

Status: queued
Model: sonnet
Id: K5-colour-correction

## Goal: Manual colour correction (owner request 2026-11-03 16:17, for 1.6.2)
Per clip/panel/scene/project (existing effect scopes): exposure, contrast, highlights, shadows, whites, blacks, temperature, tint, saturation, vibrance. Preview via WebGL/canvas shader; export via FFmpeg (eq, colorbalance, colortemperature, curves/lut generated from the same math so both match; prefer generating a 3D LUT from the shared math and applying it with lut3d in export and the same LUT in the Preview shader). Reset per slider and all; before/after toggle (split view in the Preview). Works with HDR tone mapping order (document where it sits).

- Commit: `Colour: manual colour correction`.
- Release note goes into planning/queue/0570-9ay-prep-1.6.2.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
