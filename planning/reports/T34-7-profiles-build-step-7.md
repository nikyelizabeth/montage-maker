Task: T34-7-profiles-build-step-7 (plan task 7 = P6, migration) · Result: done

Changes:
- `src/main/migration.ts` (new): preflight, backup + sha256 manifest, `migration.json` state machine, adopt (registry slot 0 + `profile-meta.json`), verify, rollback, `recoverMigration`, `pendingMigrationSync`, fault hook.
- `src/main/index.ts`: unfinished migration forces a legacy start, recovery after ready; IPC `profile:setup` (legacy role only, refused in isolated runs).
- `src/preload/index.ts`: `profile.setup`.
- `src/renderer/src/components/HomePage.tsx`: stub "Set up profiles…" button in the Profile dialog.
- `test/migration.test.ts` (new, 28 tests).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-02-profiles-plan.md` (13b entry for P6).

Commits: one commit: "Profiles: plan task 7: migration (P6)"

Checks: `npm run typecheck` clean. `test/migration.test.ts` 28/28; `profileContext` + `profileRegistry` tests pass (45 total in the run). Full `npm test`/build not run (not a stage-end task).

Agent findings: none (not requested).

Deviations / open questions:
- "Library and outputs paths resolve" is only checked for paths passed in `mustExist`; the stub passes none because settings may be encrypted. P8 should pass them.
- Set-up is refused in isolated runs without `MM_PROFILES_ROOT` (safety), so the button cannot be exercised in the normal test instance.

In-app checks: none (button is a stub; set-up disabled in isolated runs; no screenshot taken).

Manual checks needed: after P8/P9 gives a way to run with `MM_PROFILES_ROOT`, click "Set up profiles…" on a copy of Dev data and restart; full-disk behaviour is only simulated.
