Task: T29-25-tsm-build-step-25 (plan E3, Library group-by/sort) · Result: done

Changes:
- `src/shared/library.ts`: sort keys `favorite` and `recent`; `sortAssets` takes the Library `recent` list (`queryAssets` passes it); `LibraryGroupBy`, `LIBRARY_GROUPS`, `groupAssets` (type, folder, favourites, tag).
- `src/shared/types.ts`: `LibraryPrefs.group` replaced by `groupBy`.
- `src/main/settings.ts`: normalises `groupBy`, maps an old saved `group: true` to `month`, accepts the new sort keys.
- `src/renderer/src/components/LibraryView.tsx`: "Group by" select replaces the "by month" checkbox; new sort labels; entries built from `groupAssets` or `groupByMonth`.
- `test/library-ops.test.ts`: one new test (sort by favourites and recency, all four groupings, each item in one group).
- Docs: HANDOFF (Completed), CHECKLIST (E3), plan ("Changes during build").

Commits: 6aa25c2 TSM: plan task 25: Library group-by and sort (E3)

Checks: `npm run typecheck` clean. `library-ops.test.ts`: 12/12 pass. Full `npm test` and build not run (not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- `group: boolean` replaced by `groupBy` (migrated on load).
- An item with several tags appears once, under its first tag alphabetically (avoids duplicate entry ids and selection clashes).
- "Recently used" uses the Library `recent` list; the Recent place keeps its own order.

In-app checks: none (Library view not run in the harness; left to E6).

Manual checks needed: Library toolbar "Group by" select (each mode in grid, table and list views, headers and selection), the new sort options, and an existing settings file with "by month" on still showing month groups.
