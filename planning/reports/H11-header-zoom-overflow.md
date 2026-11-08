Task: H11-header-zoom-overflow · Result: partial (all done except deleting TopBar.tsx, refused)

Changes: src/shared/headerLayout.ts (tabs compact/menu tiers, hide order estimate, mode, tabs, assistant), Header.tsx (compact tabs / Workspace dropdown), styles.css, test/headerLayout.test.ts (new 550–1920 px no-overflow test), planning/app/checks/h11-run.mjs.
Commits: 80974dd UI: header never overflows at any zoom
Checks: typecheck clean; npm test 1491 tests, 1490 pass, 0 fail, 1 skipped; build OK.
Deviations: TopBar.tsx not deleted (git rm and rm refused); delete with `git rm src/renderer/src/components/TopBar.tsx`. Widths simulated by constraining the header container (window is maximised).
In-app checks: 7 combos (z100/150/200 at 1100/1280/1920 as applicable) all PASS, no overflow; shots planning/app/shots/h11-*.png.
Manual checks needed: real window at 200 % zoom.
