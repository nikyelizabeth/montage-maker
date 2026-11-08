Task: UI2-header-menus-toolbar · Result: partial (all done except the menu tooltip placement H3 and DPR 1.5 screenshots; see Deviations)

Full report: see planning/REPORT.md at the time of this task. Summary:

- Commit e17efce "UI 1.6.2: UI2-header-menus-toolbar Header, menus, toolbar".
- Header is two rows, 55 px at 1280, 1920 and 1100 wide (was 85). No third row; tools that do not fit show as icons, then go into More from the right.
- Active tab and Quick/Advanced half marked with an accent pill + underline; inactive half has a 1 px border. Menu items >= 28 px, disabled 60%, hover state.
- New test walks COMMANDS: menus, toolbar, Command Search and hotkeys use the same `runCommand`.
- typecheck clean; full npm test 1538 pass, 0 fail; build OK; in-app check `planning/app/checks/ui2-header.mjs` all PASS; screenshots `planning/app/shots/162-UI2-*.png`.
- Not done: H3 (native `title` tooltips still cover the next menu item; needs a custom tooltip), DPR 1.5 screenshots.
- Manual: readability at 150% and 200% scaling.
