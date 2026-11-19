## STATE (updated 2026-11-18 by claude-opus)
Last commit: (cp2 commit) R14-exchange cp2: help + protected path, report, follow-up (cp1 c9ef496f1)
Done: cp1, cp2. Full npm test 6034/0 fail, build ok.
Next action: none, task done; follow-up planning/queue/4001gb-R14-exchange-ui.md.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Output: c9ef496f1 + cp2 commit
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
