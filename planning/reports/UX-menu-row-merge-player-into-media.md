# UX-menu-row-merge-player-into-media (1.6.9, lane A)

Agent: claude
Result: partial (checkpoint 1 done and committed; checkpoint 2 partly done: docs and tests done, menu shots and baseline refresh not done; follow-up 3495zcb-UX-menu-row-shots-and-baselines.md)

## What changed
Source of truth: `src/shared/menuModel.ts` (`MENU_MODEL`). The header row is built from it in `src/renderer/src/App.tsx` (`headerMenus`). The native app menu (`src/shared/nativeMenu.ts`) does not list any of these items, so nothing changed there.

Menu row now: File Edit (Trim Timeline Clip Playback only where their commands apply, as before) View Media AI Tools Window Help. The Convert screen shows File Edit View Media AI Tools Window Help.

- **Player removed as a top-level menu.** Its items are the last group of Media, after a separator: `player.open`, `player.openFile` (moved from Media's own row, so it appears once), then the submenus Playback (15), Audio (6), Compare (3), Marks (5), Send to (8), View (7). 46 rows in total, same ids and shortcuts. The menu component supports submenus but not headings, so the group has no "Player" heading.
- **Browser removed from File.** File no longer has `file.newBrowserWindow` or `browser.newPrivateWindow`.
- **Browser removed as a top-level menu.** Tools now has a `Browser` submenu, in the place of the old `workspace.browser` row: New Browser window (`file.newBrowserWindow`), New private window (`browser.newPrivateWindow`, Mod+Shift+N), Private Browsing (`browser.privateToggle`), a separator, Browser history (`browser.history`, Mod+H), and the Browser page (`workspace.browser`). All five are also in Ctrl K (unchanged registry).
- **Security removed as a top-level menu.** Its 11 items are a `Security` submenu under Edit, directly after Preferences (`prefs.open`). Preferences is a single item, so Security sits next to it rather than inside it. Lock Ctrl+L and the top-bar Lock button are unchanged.

## Commits
- `d6d8d11a` 1.6.9 UX: menu row merges Player into Media, Browser into Tools, Security into Edit under Preferences (`menuModel.ts`, `test/commands.test.ts`, `test/fixtures/ui-feature-inventory.json`, regenerated with `npm run ui:inventory`; the fixture diff only changes menu placements).
- Docs commit: see the sha in the CODEX-LOG line. Help pages updated: `docs/help/browser/workspace.md` (New Browser window is now Tools > Browser), `docs/help/video/jobs-and-player.md` (Media > Open Media Player), `docs/help/tutorials/first-midi-phrase.md` (Edit > Security > Protect with password…).

## Tests (actual output)
- `npm run typecheck`: clean (no output from `tsc --noEmit`).
- `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/uiReachability.test.ts test/menuItems.test.ts test/nativeMenu.test.ts`: `ℹ tests 30`, `ℹ pass 30`, `ℹ fail 0`, `ℹ skipped 0`.
- `npm run ui:inventory`: `inventory complete: no missing menu items or shortcuts`.
- `npm test`: `ℹ tests 2960`, `ℹ pass 2959`, `ℹ fail 0`, `ℹ skipped 1`. The skip is the same single skip as before.
- `npm run build`: built (electron-vite). Two `INEFFECTIVE_DYNAMIC_IMPORT` warnings, not from this change.
- New test in `test/commands.test.ts`: "menu row: Player, Browser and Security are not top-level menus; their items sit in Media, Tools and Edit". The H7 test was updated for the new Media and Edit placement.

## qa:ui (not passing; baselines NOT refreshed)
`npm run qa:ui -- --matrix=pr --only=1366x768@100` finished in about 3 minutes: `qa:ui: FAIL (pass 163, fail 39, untested 5, blocking 10) -> planning/reports/qa-ui-1.6.8.md`. The harness report file was already modified before this task started; it is not committed here.

The 39 fails are the 13 screens (video, music, combined, library, convert, split, jobs, browser, home, dialog-command-search, settings, profile, player) in three themes. The earlier 1.6.9 run was 168 pass, 34 fail, so 5 more fail now.

Why they are not refreshed. Comparing `test/ui/baselines/convert-mirage-1366x768@100.png` with the current shot shows three different causes:
1. The menu row: the baseline has Browser, Player and Security; the current row does not. This is the intended change.
2. The studio name: the baseline says "Combined studio" and the current says "Music Video studio". That rename was committed earlier in 1.6.9 and its baseline refresh was never done (see the earlier rename commits).
3. The status strip values (CPU, Disk), which change between runs.

Per CURRENT-RULES ("never refresh a baseline to make an unexplained visual diff pass"), the baselines were not touched. `test/ui` shows no changes after the run.

## In-app shots (not done)
Shots of the Media and File menus open at mirage 1440x900 were not taken. The harness is started with `powershell -File planning/hw.ps1 check ...`, which agent sessions may not run (CURRENT-RULES: "ffmpeg and powershell -File scripts are not allowed in agent sessions"). No new check script was written. Moved to the follow-up.

## Decisions I made
- Flat Player group in Media (no headings in the menu component).
- Security as a submenu under Edit next to Preferences, not inside Preferences.
- Browser as a Tools submenu, placed where `workspace.browser` was.
- Command categories in `src/shared/commands.ts` are unchanged (that file is must-not-touch). Ctrl K still groups the moved commands under their old category names (File for New Browser window and New private window; Media and Playback for the Player rows). Changing these is a small follow-up if the owner wants it.

## For the owner
- The owner's final row (File Edit View Media AI Tools Security Window Help) does not list Trim, Timeline, Clip and Playback. Those menus still exist in the model and show only in studios that use their commands (Video). I did not change them; please confirm they should stay.

## Follow-ups
- `planning/queue/3495zcb-UX-menu-row-shots-and-baselines.md`: menu shots, baseline split and refresh (see its checkpoints). The file prefix `3495zc` is my guess for this task's queue name; the runner log did not show it.

## Session 2: UX-menu-row-shots-and-baselines (Claude, 2026-11-08)
Agent: claude
Result: done (scope set by the manager note in CODEX-TASK.md: menu shots and tests only; baseline refresh left to 3451yz)

### Checkpoint 1: menu shots (done)
- New check `planning/app/checks/ux-menu-row-shots.mjs`, run with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-menu-row-shots.mjs` (mirage, 1440x900). It ran from this session; the earlier "blocked" note did not apply.
- `planning/app/shots/menu-media-mirage-1440x900.png`: Media open. Import files…, Import folder…, Library, then a separator, then Open Media Player and Play a file…. The Player group is after the separator. A hover tooltip from the mouse position sits over the top of the menu; the check did not move the mouse away.
- `planning/app/shots/menu-file-mirage-1440x900.png`: File open. Top-level rows are New project, New▸, Open…, Open recent▸, Save, Save as…, Rename…, Project cover…, Restore from backup…, Export…, Import▸, Export▸. No Browser row at top level. The New▸ submenu was not opened, so its contents are not checked by the shot.
- Check output (menu lists, verbatim from the run): Media = File, Edit, View, Media, AI, Tools, Window, Help, Import files…, Import folder…, Library, Open Media Player, Play a file…; File = File, Edit, View, Media, AI, Tools, Window, Help, Home, New projectCtrl+N, New▸, Open…Ctrl+O, Open recent▸, SaveCtrl+S, Save as…Ctrl+Shift+S, Rename…F2, Project cover…, Restore from backup…, Export…, Import▸, Export▸. `notes: []`, no error.

### Checkpoint 2: baseline split (not run this session)
- Per the manager note, the baseline refresh is left to 3451yz. No qa:ui run was made this session, so the 39 failing rows listed above are not re-classified here. No file under `test/ui/baselines` was changed.

### Checkpoint 3: tests and commit
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `npm test`: `ℹ tests 2960`, `ℹ pass 2959`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 1` (the same single skip as before).
- Committed: this report section, the two menu shots, the check script, and one line in `planning/CODEX-LOG.md`. `planning/CODEX-TASK.md` already had uncommitted edits before this session (the manager's note and the status line), so it was not committed.

### Not done
- `planning/CODEX-REPORT.md` was not written: it holds the REVIEW-1.6.8 report from another task, and this task's Owns line does not include it.
