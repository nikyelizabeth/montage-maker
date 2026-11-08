Task: T29-24-tsm-build-step-24 (plan task 24 = E2, Media tab sort/group UI) · Result: done

Changes:
- `src/renderer/src/components/MediaLibrary.tsx`: Sort by / direction / Group by / "Where it is used" / expand-collapse all; rows from `flattenMedia` into `VirtualGrid` (`fullRow` headers); selection follows displayed order; Library data via `useLibrary()`.
- `src/shared/types.ts`, `src/main/settings.ts`: `UiPrefs.media` persisted, normalised by `normalizeMediaOrder`.
- `App.tsx`: passes arrangement and saved prefs. `ViewPanels.tsx`: passes arrangement (pop-out keeps its choice per window lifetime).
- `styles.css`: group header style.
- HANDOFF, CHECKLIST, plan ("Changes during build") updated.

Commits: 0fc273d TSM: plan task 24: Media tab sort/group UI (E2)

Checks: `npm run typecheck` clean; `mediaOrder.test.ts` 13/13. Full test/build not run (not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- Prefs stored as `UiPrefs.media` instead of a separate `MediaPrefs`.
- Pop-out Media view has no settings hook, so its sort/group is not persisted.
- No new prefs test (`normalizeMediaOrder` already covered; `normalizeUi` imports electron).
- Fold state is local component state, not in the timelineView store.

In-app checks: none (stage-end E6 covers them; the unattended run did not use the harness).

Manual checks needed: Media tab in the app: sort by each key, group by panel/scene (item appears under each), fold groups, "Where it is used" card text/height, selection with shift-click while grouped, setting survives restart, dark theme look of group headers.
