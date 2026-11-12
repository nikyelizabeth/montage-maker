# Task
Status: proposed
Model: sonnet
Agents: claude
Id: MO-W1-store
Release: 1.6.15 (split R15c)
Requested: 2026-11-10 (PLAN-1.6.15-expand; manager places)
Lane: A
Size: small
Depends: MO-contract-audit; MO-M1-picker; MO-M2-layout; PQ-2/EN-3 persistence acceptance
Owns: shared versioned preset schema, existing profile storage/import-export services, preset operations, security/preset tests; narrow to audited symbols at activation
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL in proprietary builds; no purchases; no GPU compositor; no second VOR/effects engine
Tests: npm run typecheck; new preset validation/isolation/roundtrip tests; node --import ./test/ts-hooks.mjs --test test/projectFile.test.ts test/profileContext.test.ts; npm test twice; full npm test; npm run build
Start-NOW: no
Cursor-suitable: no
Architecture status: APPROVED IMPLEMENTATION
Slice: R15c
CSV/inventory: see 00-INDEX.md coverage table
Preservation: refreshed from planning/roadmap/drafts/1.6.15/3925-MO-W1-store.md; every source-acceptance line remains acceptance; extend existing keyframes/VOR/overlays/filters/text path — never a second effects engine or GPU compositor

# Goal
W1 first slice: named reusable text styles/effect stacks/transition sets/looks in existing profile stores.

## Checkpoints
1. Audit current implementation/contracts and dependencies. Done when exact missing symbols, existing behavior/test commands, applicable source lines and fixtures are recorded; dependency reports establish completion, not a scheduled number.
2. Implement the bounded slice. Done when: Save/load/version/import/export preserve exact params/unknown supported fields; conflict preview; explicit choice for cross-profile sharing. Bounded schema/count/size/path validation rejects malformed/executable data atomically. Protected blobs/indexes/previews encrypted; hidden/decoy/private isolation/lock cancel tested. No new crypto policy. Final browser/full original W1 acceptance in MO-preset-browser.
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

## Preservation: verbatim original task
Release: 1.6.15
Preservation: unchanged original below; all acceptance retained across this task and explicitly named companion, with final acceptance in companion. Historical release-note destinations route to 3948-prep-1.6.15.md; current lane/commit rules win.

# Task

Status: queued
Model: sonnet
Id: W1-style-presets

## Goal: Style presets (owner request 2026-11-03 16:17, for 1.6.36)
Save and reuse named presets for text styles, effect stacks, transition sets and looks; preset browser; import/export preset files; share across profiles only when the user chooses.

- Commit: `Presets: text, effects, transitions and looks`.
- Release note goes into planning/queue/1070-9hy-prep-1.6.36.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
