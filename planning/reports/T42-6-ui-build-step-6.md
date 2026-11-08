# Report

Task: T42-6-ui-build-step-6 (plan task 6 = H2b) · Result: done

Commit bdaec6f "UI: plan task 6: register App handlers as commands; old dropdowns render from the registry".
Changes: App.tsx (handlers registered as commands, dropdowns resolved from the registry), new store/menuItems.ts, new test/menuItems.test.ts, HANDOFF/CHECKLIST/build notes.
Checks: typecheck clean; menuItems + commands tests 16/16; build ok; in-app h2b-run.mjs PASS (screenshot planning/app/shots/h2b-project-menu.png). Full npm test not run (not stage end).
Deviations: menu tooltips now use command descriptions; no "Esc" label on Leave focus; Lock/Mixer/Tutorial/Assistant/Export/Undo/Redo remain TopBar props.
Manual checks: protected/locked project menus only unit-tested.
