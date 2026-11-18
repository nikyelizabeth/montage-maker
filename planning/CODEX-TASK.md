## STATE (updated 2026-11-18 by claude-opus, session 8)
Last commit: (this commit) R13-combined-mix cp1+cp2
Done: cp1 dark flag COMBINED_EXPORT_MIX + export mix path (src/main/renderCombinedMix.ts, render.ts BatchHooks.combinedMusic; video-only never asks for music); cp2 parity smoke (click 0.000 ms, sum 7.45e-9 / 0.0000 dB). combinedMix 9/9, full npm test 5950/5940/0 fail, build ok. Report planning/reports/R13-combined-mix.md.
Next action: none for this task. Manager: queue the proposed R13-combined-mix-wire (hook wiring in jobs.ts, protected music lanes, in-app parity, flag on, help) from the report.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: R13-combined-mix
Release: 1.6.15
Lane: A
Size: large
Depends: R13-transport
Owns: native/audio-service/** (combined preview/export mix), src/main/**/render*, docs/FLAGS.md (flag only), test/**/combinedMix*, planning/reports/R13-combined-mix.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; unprotected derived media on disk
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Music Video preview/export mix via audio service behind feature flag; FFmpeg video path licence-clean for release profile.

## Checkpoints
1. Preview mix path + flag. Done when tests PASS; video-only unaffected.
2. Export parity smoke. Done when fixture hashes/tolerances quoted.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.





## Runner 2026-11-17T11:08:29: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

