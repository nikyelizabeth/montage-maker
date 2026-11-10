# Task
Status: proposed
Model: sonnet
Agents: claude
Id: CO-model
Release: 1.6.14 (split R14a)
Requested: 2026-11-10 (PLAN-1.6.14-expand; manager places)
Lane: A
Size: small
Depends: CO-audit; E03 evaluated; E06 from text evaluation before 1.6.15
Owns: src/shared/colour/, src/shared/vor/, src/shared/montage/, src/shared/oplayer/, test/, docs/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL in proprietary builds; no purchases; stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted feature tests; full npm test and npm run build at final checkpoint; affected native checks; stronger source obligations preserved
Start-NOW: no
Cursor-suitable: no
Architecture status: APPROVED IMPLEMENTATION
Slice: R14a
CSV/inventory: see 00-INDEX.md coverage table
Preservation: refreshed from planning/roadmap/drafts/1.6.14/3810-CO-model.md; every source-acceptance line remains acceptance; extend existing VOR/colour-policy/HDR/pasteAttributes/HEIC — never a second colour engine

# Goal
APPROVED IMPLEMENTATION: shared typed nondestructive adjustments, SA1/SA3 colour/alpha/precision/order, units/defaults, scope inheritance and capabilities.

## Checkpoints
1. Audit current code/contracts and acceptance sources. Done when exact missing symbols, bounded ownership, prerequisite reports, fixtures and test commands are recorded without repeating verified work.
2. Complete the smallest compatible slice. Done when: Old projects render unchanged, unknown fields preserved, undo/assistant/save/reopen agree; every op declares cost, CPU/fallback, live status, RoI/halo and EN-8 fixture. Split further before review if work exceeds three hours; retain all remaining criteria and keep partial controls hidden.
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

## Preservation note
Release: 1.6.14. Historical prep destinations resolve to 3848 / per-slice gates at activation; no criterion removed. Companion tasks share common original K5–C4 criteria where applicable.
