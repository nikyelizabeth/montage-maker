## STATE (updated 2026-11-18 by claude-opus)
Last commit: (cp1 commit) R14-exchange cp1: exchange package write/read
Done: cp1 (src/shared/exchange.ts, src/main/exchange.ts, test/exchange.test.ts 7/7 incl. protected tests)
Next action: cp2 help page docs/help/music-video/stem-exchange.md truthful (module only, no UI yet), report, follow-up for UI/IPC wiring, full npm test + build.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R14-exchange
Release: 1.6.16
Lane: A
Size: medium
Depends: R12b-stems-midi
Owns: src/shared/**/exchange*, src/main/**/exchange*, test/**/exchange*, docs/help/**/exchange*, planning/reports/R14-exchange.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL without owner review; plaintext protected media in packages
Patent: none known
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; test:native if native touched
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Stem/project exchange package (encrypted when protected).

## Checkpoints
1. Package write/read round-trip. Done when tests PASS.
2. Help + protected path. Done when encrypted fixture PASS.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns; reuse shared registries/tokens.
- No protected plaintext on disk/shared cache; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL without owner review; no trademark product names in UI/help.
- Patent: build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots.
- Commit after tests with "<release> <area>: <Id> ... (<Agent>)".
