Task: F6d-inapp-workspace-menus · Result: partial (all in-app checks run; only item 6, `git rm TopBar.tsx`, was refused)

Full report: see `planning/REPORT.md` (identical). Summary:
- Commit bc587ab QA: 1.6.1 in-app checks part 3 (App.tsx: applying a preset without the assistant closes it; LayoutPanel.tsx: "1 panel" singular).
- typecheck clean; npm test 1524 tests, 1523 pass, 0 fail, 1 skipped; build OK.
- In-app checks 1–5 pass (menu commands, timeline undock/dock with zoom+scroll kept, preset save/restore after the Assistant fix, per-window-state with two data folders, menus/rail label/"1 panel" at 1280 and 1920). Shots: planning/app/shots/f6d-*.png.
- Open: `git rm src/renderer/src/components/TopBar.tsx` was refused (don't-ask mode); nothing imports it.
- Gate verdict for 1.6.1: items 1–5 pass; only the empty TopBar.tsx stub removal remains (harmless).
