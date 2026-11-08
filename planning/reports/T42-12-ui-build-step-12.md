Task: T42-12-ui-build-step-12 (plan task 12 = H5: Header + headerLayout + icons) · Result: done (one leftover: delete `TopBar.tsx` by hand)

Commit: 0829a31 UI: plan task 12: Header (two rows), headerLayout, icons, MenuBar mounted, TopBar replaced

Checks: typecheck clean; headerLayout 7/7, chrome/menuItems/shortcuts pass; build ok; in-app `planning/app/checks/t42-12-run.mjs` 8/8 (shots `planning/app/shots/t42-12-*.png`).

Deviations: `git rm`/`git mv` refused unattended, so `src/renderer/src/components/TopBar.tsx` is an empty stub (delete it); no profile chip and no contextual toolbar yet (H8); row 2 is 28 px, header 57 px total.

Full report: see planning/REPORT.md at the time of this task (same content as the HANDOFF "UI plan task 12" entry and the build notes "H5").
