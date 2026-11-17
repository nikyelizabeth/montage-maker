## STATE (updated 2026-11-16T18:40 by claude-opus)
Last commit: R12b-burn-data-disc cp2 (help + COVERAGE + report); cp1 63fcb46eb
Done: cp1 data disc burn service + tests; cp2 help video/burn-data-disc.md, COVERAGE, offline help, report, log; follow-up queue/3615db-R12b-burn-data-disc-b.md (dialog)
Next action: none (task done)
Failing: none from this task (automationWire engine-session test flaked once in the full run, passes alone)
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-burn-data-disc
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-burn-audio-cd
Owns: src/main/**/burn* (data mode), src/renderer/**/export/**/burn*, test/**/burn*, docs/help/**/burn*, planning/reports/R12b-burn-data-disc.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; real-disc only with MM_REAL_DISC_TESTS=1 owner-attended
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Data disc burn (Export/Archive Burn to disc) reusing burn service.

Hardware: optical drive + owner presence for real-disc.

## Checkpoints
1. Data mode burn + fixtures. Done when simulated PASS.
2. Help updated. Done when COVERAGE entry exists.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
