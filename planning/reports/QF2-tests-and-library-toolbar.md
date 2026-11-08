Task: QF2-tests-and-library-toolbar · Result: done

Changes:
- `test/qaFixes162b.test.ts` (new, 8 tests): old-project save round trip for file versions 1-4 (load -> save -> load identical, media/seed/music kept); hand-edited `workspaceMode` and `studios` values (invalid -> Video / dropped or clamped, no throw); Home (`hubTiles`, `hubRecents`, HubView source) carries nothing from locked/hidden/decoy areas; every docs/src/test path named in `docs/roadmap/feature-inventory.csv` exists.
- `src/renderer/src/components/LibraryView.tsx`: Toolbar gets a "View ▾" toggle; the second row (sort, direction, group, subfolders, view, thumbnail size) is the same controls, now collapsible.
- `src/renderer/src/styles.css`: at `max-height: 800px` the second row is hidden until "View ▾" is opened, search is 140 px, tighter padding/gaps. At greater heights nothing changes (toggle is `display:none`).

Commits: 91f3aa0 QA fixes 1.6.2: missing tests and compact Library toolbar

Checks: typecheck clean. New test file 8/8. Full `npm test`: 1687 tests, 1686 pass, 0 fail, 1 skipped. `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- Round-trip test compares load -> save -> load (idempotence) rather than diffing against the old file, because loading upgrades the version and generates the arrangement (the allowed differences).
- Feature-inventory test checks only `docs/`, `src/`, `test/` paths; `planning/` and `queue-hold/` references are not checked (gitignored/outside the repo).
- Not done (not in task): HANDOFF/CHECKLIST not updated.

In-app checks (`planning/app/checks/162-qf2-run.mjs`, fresh isolated instance, 13 Library items):
- 1280x720: PASS. Toolbar height 68 -> 31 px; 13 cards fully visible in the first view (was none without scrolling per UI0 note); `planning/app/shots/162-qf2-1280x720.png`.
- 1280x720 with "View ▾" open: PASS, sort/group/view row shows, 10 cards still visible; `162-qf2-1280x720-view-open.png`.
- 1920x1080: PASS, unchanged two-row toolbar, no toggle; `162-qf2-1920x1080.png`.
- 1280x720 at DPR 1.5: PASS, same as 720 (31 px toolbar); `162-qf2-1280x720-dpr1.5.png`.
- Observed: search placeholder is cut off ("Search titles, file nar") at the narrower width; cosmetic.

Manual checks needed: detached Library window at short heights (not checked); the media-query uses window height, so a tall window on a small-height pane is not distinguished.
