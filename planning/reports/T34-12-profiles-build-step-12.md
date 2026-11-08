Task: T34-12-profiles-build-step-12 (plan task 12 = P11, sharing) · Result: partial

Changes:
- `docs/spec/2026-11-02-profiles-plan.md`: new section 5.6 (written sharing design), "Changes during build" entry for P11.
- `src/shared/sharing.ts` (new): index shape, validation/sanitising, permission matrix `can()`, `ShareError`.
- `src/main/sharedArea.ts` (new): `shared.idx` + `.bak` under a pipe mutex, membership, shared project files, single editor via named pipe, `sweepProfile`.
- `test/sharing.test.ts` (new, 9 tests).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: P11 recorded.

Commits: 85092ae Profiles: plan task 12: sharing design and shared area (P11)

Checks: `npm run typecheck` clean. `test/sharing.test.ts` 9/9 pass. Full `npm test` / `npm run build` not run (not a stage-end task).

Agent findings: `senior-engineer` reviewed the written design (proceed with changes); blockers applied (random root id for pipe names, check-and-write inside the index mutex with an `updated` guard, hidden ids swept from both index copies, digest instead of id on the edit pipe, `.bak`-first writes, size/link limits). P12 notes recorded in the plan.

Deviations / open questions:
- Partial: no IPC, UI or registry hooks yet; `SharedArea` has no caller.
- Registry removal does not yet call `sweepProfile`; visible-to-hidden conversion does not yet refuse/sweep owned shared items.
- `library` items have no storage until P12.

In-app checks: none (no UI changed).

Manual checks needed: none yet.
