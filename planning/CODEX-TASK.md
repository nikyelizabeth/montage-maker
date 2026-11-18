## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) R13-cache-freeze cp1+2
Done: cp1 freeze/cache status model (src/shared/music/freezeStatus.ts) + cp2 invalidation rules proven by fixtures (test/cacheFreeze.test.ts 11/11) + help docs/help/music/freeze-status.md; MAP regenerated; full npm test 5974/5964 pass/0 fail/10 skip. Depends R13-combined-mix was already done (de34636af); earlier waiting sessions were wrong.
Next action: none, task done. Manager: queue proposed R13-cache-freeze-wire (see report Follow-ups).
Failing: none.
Files in progress (uncommitted): none of mine. Other agents' staged/modified files left untouched.

# Task
Status: done
Model: opus
Agents: claude-opus
Id: R13-cache-freeze
Release: 1.6.15
Lane: A
Size: medium
Depends: R13-combined-mix
Overlap-ok: yes (manager 2026-11-18 06:53; lane B is tests-only; additive-only)
Owns: src/shared/**/freeze*, src/main/**/cache* (mix freeze), test/**/cacheFreeze*, docs/help/**/freeze*, planning/reports/R13-cache-freeze.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; plaintext protected derivatives
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Cached mix / frozen stem status + invalidation rules.

## Checkpoints
1. Freeze/cache status model. Done when unit tests PASS.
2. Invalidation + help. Done when fixtures prove stale detection.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.


## Runner 2026-11-18T00:46:39: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

