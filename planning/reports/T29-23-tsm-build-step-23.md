Task: T29-23-tsm-build-step-23 (plan E1) · Result: done

Changes:
- `src/shared/mediaOrder.ts` (new): `sortMedia`, `buildUsage`, `groupMedia`, `flattenMedia`, `normalizeMediaOrder`, prefs/key lists.
- `test/mediaOrder.test.ts` (new): 13 tests.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-02-tsm-plan.md` ("Changes during build").

Commits: b0b96ac TSM: plan task 23: media order (sort, group, usage, virtual rows) (E1)

Checks: `npm run typecheck` clean. `mediaOrder.test.ts` 13/13 (20 000 items sort+group about 100 ms). Full `npm test`/build not run (not a stage-end task). One test failure found a real bug on the first run (two catch-all folder groups shared a key); fixed.

Agent findings: none consulted.

Deviations / open questions:
- Plan group key "unassigned" is implemented as `assignment` (Assigned to panels / Unassigned, from `MediaItem.panels`).
- Library data arrives through a `lib(assetId)` lookup (`LibInfo`). "Recently used" uses `lastUsedMs`, which has no Library source yet, and falls back to the item's last position in the montage. E2 must decide where `lastUsedMs` comes from (or accept the fallback).
- The module has no UI and is not wired anywhere (E2).

In-app checks: none (pure module).

Manual checks needed: none.
