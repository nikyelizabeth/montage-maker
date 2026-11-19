## STATE (updated 2026-11-19T12:45-08:00 by cursor)
Last commit: (this commit) 1.6.16 flags: R14-flags-audit Combined/mastering FLAGS recovery audit, no removals (cursor)
Done: cp1 FLAGS recovery+audit section; cp2 flagsCombinedAudit + combinedMix 13/13, typecheck, full npm test 6109/6099/0 fail/10 skip, build ok, docs:map
Next action: none (task done; Removals planned: none — enable/retire stays on R13-combined-mix-wire + FLAGS criteria)
Failing: none
Files in progress (uncommitted): none for this task; entry dirty shared planning noise not ours

# Task
Status: done
Model: haiku
Agents: cursor
Id: R14-flags-audit
Release: 1.6.16
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: small
Depends: R13-combined-mix
Overlap-ok: yes (manager 17:51: 1.6.16 priority; validated merge + tests decide)
Owns: src/renderer/ shared design-system as audited; docs/help/; docs/FLAGS.md for flags task; test/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched
Start-NOW: partial
Cursor-suitable: yes

# Goal
MT-3: new Combined/mastering flags + recovery paths audit; plan removals only when criteria met.

## Checkpoints
1. Implement smallest missing slice. Done when acceptance in Goal met or follow-up filed.
2. Verify help/tests/shots as applicable. Done when report quotes evidence.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

Patent: none known.
Manager note (2026-11-13 08:52): 1.6.12 work-ahead in lane B; anything user-visible goes behind the 1.6.12 feature flag.


## Runner 2026-11-13T09:05:51: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

