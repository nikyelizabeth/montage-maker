Task: G7-browser-multi-window · Result: done

Changes:
- `src/shared/browserWindows.ts` (new): pure rules: per-window tab lists, move / merge / remove, caps (8 windows, 12 tabs per window, 40 in all) with their messages, restore filtering (Guest, locked, "Remember pop-outs" off).
- `src/shared/browser.ts`: `SavedBrowserWindow`, `BrowserData.windows`, `normalizeSavedWindows`; `BrowserState.windowId` + `windows`.
- `src/shared/browserMenu.ts`: `link:newwindow`, `page:tabwindow`.
- `src/main/browser.ts`: tabs belong to a window; per-window state, geometry and media sidebar; `windowOfSender`; actions `newWindow`, `moveTab`, `mergeAll`; `reparent` keeps tab id and history; Ctrl+N in a page; Browser lock closes/reopens all windows; remembered windows.
- `src/main/workspaceWindows.ts`: `openBrowserWindow`, `browserWindowPlace`, `closing` hook. `src/main/index.ts`: hooks, `wakeBrowser()`, `freezeBrowserWindows()` in `beforeLock`.
- Renderer: `BrowserView.tsx` (+ window, tab menu, Windows menu, drag out / drop, Ctrl+N), `ViewApp.tsx`, `App.tsx` (File > New Browser window).
- Tests: new `test/browserWindows.test.ts` (9); `browserMenu.test.ts`, `owners.test.ts` adjusted. Docs: HANDOFF, CHECKLIST. Release-notes line was already in the 1.6.1 queue file.

Commits: a58490f Browser: multiple windows and moving tabs between them

Checks: typecheck clean; full suite run twice, no failures at the end (first run found two source-wiring tests that match index.ts text; fixed); build ok.

Agent findings (senior-engineer): no blockers. Fixed: late flush while locked would wipe saved session/windows; destination window checked before move/merge. Noted: freeze ignored after 15 s; per-tab layout/push on window close is O(n) per tab (small caps).

Deviations / open questions: extra windows restore regardless of the "On start" setting; closing an extra window by hand closes its tabs without asking; restored only after the first project load of a run.

In-app checks (g7-run.mjs, 17/17 pass, shots planning/app/shots/g7-*.png): 2 extra windows; move main -> window 2 -> back (id and history kept); tear-out and drop by synthetic drag; open link / move tab to new window (menu actions); cap message; merge all; clean quit + restart restores 2 windows; Browser lock closes all, unlock restores. Shots show tab strips only (pages are native views).

Manual checks needed: real mouse drag out of the strip and onto another window's strip; Ctrl+N with page / address bar focus; tab right-click menu wording; window placement on a second monitor and after restart.
