Task: F6-qa-before-1.6.1 · Result: partial (gate NOT passed: most of the in-app acceptance checks were not run; TASK.md Status set to blocked so the planner holds 1.6.1)

Changes:
- `src/main/workspaceWindows.ts`: `windows.json` written with `writeAtomic`; workspace presets now load/save through the app store (`ensurePresets`, `wspresets`), migrating a plaintext list from an old `window-state.json`.
- `src/main/storage.ts`: new AppFile `wspresets` (encrypted whenever app data is encrypted).
- `src/shared/windowState.ts`: `serializeWindowState` leaves preset names out (unless carrying an unmigrated old list).
- `src/main/index.ts`: preset IPC handlers await `ensurePresets()`; Browser hook `neutralTitles`.
- `src/shared/browserTitle.ts` (new), `src/main/browser.ts`, `src/main/background.ts`: extra Browser window title is neutral while the app/Browser is locked, in a decoy session, or with privacy "no names" / hidden; title also refreshed on app lock.
- `src/renderer/src/store/bgLayerEdit.ts`: background layer/split edits re-stamp `generatedFrom` when the arrangement was current (no false Rebuild banner), same rule as F1b.
- `src/renderer/src/styles.css`, `LayoutPanel.tsx`, `help/tooltips.ts`: rail label no longer breaks mid-word; "N panels" and "Edit in preview" no longer wrap badly; menus highlight only the focused row (hover moves focus); no tooltip on a control whose menu is open.
- Tests: new `test/browserTitle.test.ts` (3), added case in `test/windowState.test.ts`, updated `test/workspacePreset.test.ts` round trip.

Commits: 4811e2f QA: pre-1.6.1 checks

Checks: typecheck clean. Full test suite: one failure (old preset round-trip expectation), fixed and re-run green for that file; no other failures. `npm run build` OK. (The full suite was not re-run in full after the one-test fix.)

Agent findings: none consulted here. Gate step 1 confirmed from `planning/reports/T42-24-ui-build-step-24.md`: S2 had senior-engineer (no blockers; 3 deferred items, now fixed here) and qa-engineer (no blockers).

Deviations / open questions:
- Not done (no in-app run): G1–G7, BX/BX2 (incl. the Library-in-fresh.mjs extension and the 200 ms workspace-switch test), WX WebP exports, G4 clicks, transparent GIF/animated alpha WebP Preview-vs-export, every Browser right-click item, workspace preset save/restore, two-profile window state, Timeline undock/redock, menu commands (Save/Undo/Lock/Assistant). Nothing found failing, but none verified.
- Rebuild banner: not reproduced. By code reading, project-scope backgrounds (`render.effects`) are already excluded from `recipeHash`, and scene/panel backgrounds are arrangement-only, so the banner in g5-a-split.png most likely came from the fixture rather than the split. The re-stamp is a safe guard; the "two right half rows" was not investigated.
- Panel menu cut off: `Media` is already a submenu with a scrolling max-height popup (`Popup.tsx`, `.menu`); not re-checked in-app.
- `src/renderer/src/components/TopBar.tsx`: delete refused (`rm` denied); it is a 3-line empty stub, still needs `git rm`.
- Menu highlight, tooltip, rail-label, "2 panels" fixes are by code reading only; the 1920 header shot shows "1 panels" unwrapped.
- Header height is still 57 px at 1920 and 85 px at 1280 (acceptance target <= 56 unmet, known).
- `cp` to create this copy was refused; written with the Write tool.

In-app checks: `t42-24-final.mjs` re-run on the new build: header heights (57/85/85), 13 menus open, Command Search 10 ms, 20 pop-out/dock cycles stable: PASS. Header looked at by eye (`planning/app/shots/t42-24-header-1920.png`) against `docs/spec/2026-11-03-ui-reference-resolve.png`: same structure (menu row in the title bar, thin labelled tool row with dividers); ours is a bit taller (extra step row) and lacks the thin icon strip.

Manual checks needed: everything under "Not done"; dark title bar, real second monitor / mixed DPI, 125/150/200 % scaling, locked-Browser window title in the taskbar.
