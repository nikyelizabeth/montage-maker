## STATE (updated 2026-11-12T20:55 by claude-opus)
Last commit: (this commit) TEST-windows-background-and-desktop2
Done: maximize/fullscreen leak, bringToFront guard, desktop mode + lane mapping, docs, unit tests, desktop check, qa:ui row
Next action: none (task done); manager copies the rule line from the report into CURRENT-RULES
Failing: test/rtEngine.test.ts native flood timing check (pre-existing, timer resolution; not this task)
Files in progress (uncommitted): none

# Task

Status: done
Output: see CODEX-LOG.md line for TEST-windows-background-and-desktop2
Model: opus
Agents: claude-opus
Id: TEST-windows-background-and-desktop2
Release: infra (owner 2026-11-12 20:24 PT: test windows must stop taking over the screen)
Lane: A
Size: medium
Depends: none
Overlap-ok: yes
Owns: src/shared/testHooks.ts, src/main (test-window placement only, under MM_TEST_HOOKS), native helper for virtual desktops (new small tool or addon, Windows only), planning/app/*.mjs and planning/app/checks/*.mjs (window-mode env only), docs/TESTING-WINDOWS.md
Must-not-touch: product behaviour outside test hooks, planning/run-agents.ps1, real-click check logic

## Goal
Owner choice: (1) background everywhere possible + (2) second virtual desktop.
1. Background by default: audit every check/harness that sets MM_TEST_WINDOW_MODE=foreground (or launches visible windows). Remove forced foreground wherever OS-level mouse/keyboard input is NOT needed (screenshots, CDP-driven checks, qa:ui rows). Keep foreground ONLY for checks that send real OS input (browser-real-clicks.mjs and any other listed explicitly in docs/TESTING-WINDOWS.md with the reason).
2. Second virtual desktop: new mode MM_TEST_WINDOW_MODE=desktop2 (make it the default under test hooks when a second Windows virtual desktop exists): after each test BrowserWindow is created, move it to a virtual desktop that is NOT the user's current one, using the documented IVirtualDesktopManager::MoveWindowToDesktop (own-process windows only); find a target desktop GUID from HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\VirtualDesktops (VirtualDesktopIDs) - never create desktops via undocumented APIs. If only one desktop exists, fall back to background mode (no focus steal, show inactive) and log a one-line hint "create a second desktop with Win+Ctrl+D". Never steal focus or activate windows in any test mode except foreground.
3. Verify screenshots still work for windows on the other desktop (DWM may cloak them): if capturePage/CDP screenshots come back blank there, use offscreen rendering or a 1-px offscreen position fallback for screenshot-only checks and document it. Prove with a check run: shots non-blank in desktop2 mode.
4. Agents: add to docs/TESTING-WINDOWS.md and report text for the manager to copy into CURRENT-RULES: "never set MM_TEST_WINDOW_MODE=foreground by hand; only the listed real-input checks use it".
5. Tests for the mode selection logic; one qa:ui pr row + one check run in desktop2 mode with non-blank shots. Report planning/reports/TEST-windows-background-and-desktop2.md, Status: done.

## Owner update 2026-11-12 20:28
The owner created Desktops 2, 3 and 4 and said all three may be used. Change the desktop2 mode to pick a desktop per lane so parallel checks never share or collide:
- Lane A (montage-maker-dev) -> Desktop 2; lane B (montage-maker-laneb) -> Desktop 3; anything else (release-auto, QA, lane C) -> Desktop 4.
- Allow an override MM_TEST_DESKTOP=<n> (1-based index from VirtualDesktopIDs). Never use the desktop the owner is currently on; if the chosen one is current or missing, use the next free one of 2-4, then fall back to background.
- Name the mode MM_TEST_WINDOW_MODE=desktop (keep desktop2 as an alias). Make it the default when 2+ desktops exist.
- Document the mapping in docs/TESTING-WINDOWS.md.

## Manager 2026-11-12 20:35 (owner: "it is still doing it")
- Overlap-ok set on purpose: lane B's unmerged src/main/index.ts change is browser/security code. Keep your index.ts edits inside installTestWindowBehaviour and the test-mode reveal code only, so integration stays clean.
- Known cause to fix FIRST: background mode still shows windows on the owner's current desktop (showInactive), and the reveal path calls editor.maximize() when the plan maximizes, which SHOWS AND ACTIVATES the window even in background mode. In quiet modes patch maximize to: set bounds to the work area + showInactive (no activation); log suppress:maximize.
- Then desktop placement (Desktops 2/3/4 exist). Note: IVirtualDesktopManager::MoveWindowToDesktop only works for windows owned by the calling process, so it must run inside the Electron main process (small N-API/native helper or an existing native module), not from an outside tool.

## Manager 20:38 (owner order: "fix it now")
The owner wants this landed ASAP: the windows currently show on every desktop he switches to. Do checkpoint order: (1) maximize/show never activates in quiet modes, (2) desktop placement, (3) docs. Commit after (1) as soon as its tests pass so it reaches develop quickly. This task itself may use visible test windows to verify placement; all OTHER checks use hidden.

## Manager 20:44 URGENT (owner report: "its on all screens")
The owner sees the test window on EVERY virtual desktop during your desktop-mode qa:ui run. Root cause found: installTestWindowBehaviour called `created.setFocusable(false)`; on Windows Electron's focusable:false implies skipTaskbar (WS_EX_TOOLWINDOW), and tool windows are shown on all virtual desktops, so MoveWindowToDesktop cannot pin them. The manager removed that line in src/main/index.ts (comment left in place; re-read the file before editing). Keep it removed; focus is already blocked by the patched show/focus/moveTop. Add a test that asserts quiet mode never calls setFocusable(false) / setSkipTaskbar(true) on test windows, and in your desktop check assert the window is NOT WS_EX_TOOLWINDOW and IsWindowOnCurrentVirtualDesktop is false after the move. Rebuild before the next visible run.
Also: src/main/index.ts is CRLF in the working tree right now; before committing make sure `git diff --stat src/main/index.ts` shows only your real changes (no whole-file line-ending rewrite).
