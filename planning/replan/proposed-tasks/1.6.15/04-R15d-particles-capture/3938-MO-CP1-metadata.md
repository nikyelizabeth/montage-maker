# Task
Status: proposed
Model: sonnet
Agents: claude
Id: MO-CP1-metadata
Release: 1.6.15 (split R15d)
Requested: 2026-11-10 (PLAN-1.6.15-expand; manager places)
Lane: A
Size: small
Depends: MO-contract-audit; existing capture writer acceptance; G-CAPTURE decision IF backend adoption needed (future4099y0, not presumed)
Owns: capture activity metadata contract/adapter in existing capture service, permission/retention checks, recording tests; narrow to audited symbols at activation
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL in proprietary builds; no purchases; no GPU compositor; no second VOR/effects engine
Tests: npm run typecheck; consent/stop/lock/kill/retention recording tests via hardware wrapper; protected scan; permissions harness; full npm test; npm run build
Start-NOW: no
Cursor-suitable: no
Architecture status: EXPERIMENT (G-CAPTURE; no backend replacement without gate)
Slice: R15d
CSV/inventory: see 00-INDEX.md coverage table
Preservation: refreshed from planning/roadmap/drafts/1.6.15/3938-MO-CP1-metadata.md; every source-acceptance line remains acceptance; extend existing keyframes/VOR/overlays/filters/text path — never a second effects engine or GPU compositor

# Goal
Explicitly capture click/keystroke/cursor activity for autozoom without backend replacement.

## Checkpoints
1. Audit current implementation/contracts and dependencies. Done when exact missing symbols, existing behavior/test commands, applicable source lines and fixtures are recorded; dependency reports establish completion, not a scheduled number.
2. Implement the bounded slice. Done when: Opt-in/OS permission, indicator/immediate Stop, no DRM bypass or silent unrelated input collection. Minimized activity metadata, sensitive-input exclusion, encrypted profile retention; capture remains safe after cancel/crash/disk-full/lock. Platform limits truthful. If no safe current hook, record waiting on1.6.17/G-CAPTURE; pure generator continues, never fabricate capture or mark CP-1 complete.
3. Validate/document. Done when targeted checks/typecheck, final full test/build, applicable real harness/parity/platform and help/tutorial evidence pass with actual output recorded, map freshness checked and validated work committed. If checkpoint 2 exceeds 3h, split successor task(s) BEFORE REVIEW/QA, preserve every criterion, keep unavailable controls hidden.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse `shared/montage/keyframes.ts` + kfExpr, KeyframeControls/KeyframeLane, `shared/vor/*` (descriptive metadata today — not a second executor), A2–A4 filters/overlays/transitions, `overlayPresets`, existing text/Chromium path, pasteAttributes, oplayer — never a second effects/motion engine.
- Every new visual op: id/version, typed units/ranges, colour/alpha, temporal behaviour, CPU/export path, cost/reduced-preview, live capability, RoI/halo or honest whole-frame limit, EN-8 golden + Preview/Export parity (ARCH-3/ARCH-7). No compositor replacement.
- No protected plaintext on disk/shared cache; presets/indexes/previews/brand assets encrypted per profile; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service; D-005 refuse unsupported protected paths.
- Licence-clean only; no GPL in proprietary builds without owner review; imported presets untrusted (W1); font/asset licences retained; no purchases; codec changes update CODEC-LICENSING/notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial (HD-1/2). Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "1.6.15 <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done. G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-TEXT/G-CAPTURE never self-approved. E06 remains EXPERIMENT — use current Chromium text absent TextSpec adoption evidence. CP-1 never silently dropped; fixture-only ≠ capture.
- SP-2/SP-3: one effect stack / keyframe / preset model across studios; Freeze/Unfreeze/Recreate where meaningful. S1/S2/S3 + RH-1 apply; never quarantine parity/security/recording tests.

## Source acceptance (preserved)
Read planning/roadmap/drafts/1.6.15/00-overview.md + source-acceptance.txt; every applicable requirement line is acceptance. Current RELEASE-MAP milestone **1.6.15 Shared effects and motion library** wins over historical 1.6.18 effects version numbers in older notes. Future/deferred features never implicitly approved. Preserve every criterion from embedded original M1/M2/W1 queue-hold texts (companion slices share common criteria). Narrow Owns to exact paths/symbols and targeted test filenames at activation.

## Preservation note
Release: 1.6.15. Historical prep destinations resolve to 3948 / per-slice gates at activation; no criterion removed. Companion tasks share common original M1/M2/W1 criteria where applicable.
