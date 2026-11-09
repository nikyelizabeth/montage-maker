# Task

Status: done
Model: sonnet
Id: FIX-menu-row-always-visible
Release: 1.6.9
Lane: A
Size: small
Depends: none
Owns: the menu row component (File/Edit/â€¦ row; Grep "menu-row"/"menubar" in src/renderer/src), Header.tsx / App.tsx layout conditions that hide it, focus/fullscreen/compact layout CSS, tests
Must-not-touch: menu contents (3451ye owns them), Login/lock and first-run Onboarding (they have no menu row by rule)

# Goal
Owner 2026-11-08 16:27 PT (seen in 1.6.8): "the very top toolbar with File, Editâ€¦ disappears on Music and Video â€” it should always remain." CURRENT-RULES already says the menu row stays on every app screen except Login/lock and first-run Onboarding.
Find EVERY condition that hides it. Check at least: Video Quick and Advanced; Music Arrange/Mix/Edit; Music Video studio; Player/Library/Browser/Split/Convert/Jobs/Home; after switching studio tabs and pages; focus/zen/"maximise timeline" modes; full screen (F11) and Electron fullscreen; preview full-screen; narrow windows (1024 wide) and 150 % scale; pop-out (detached) panel windows (they may use their own slim row â€” decide by the rule: every app window except Login/Onboarding keeps it); after unlocking from the lock screen; packaged build vs dev (`npm run build` output started via planning/app/start.ps1) â€” e.g. a CSS rule, `autoHideMenuBar`/`setMenuBarVisibility` in main, a `compact`/`studioBarOn` branch in Header.tsx, or a layout that overlays the row.
Fix so the row is always rendered and visible (never covered/clipped; it may shrink its padding on narrow windows; extra menus overflow into a "â€¦" at the end, never the whole row). In true OS full screen keep it visible too.
Root cause(s) with file:line in the report.

## Checkpoints
1. Reproduce (in-app harness, every state above) and list which states hid it.
2. Fix + an in-app check `planning/app/checks/ux-menu-row-everywhere.mjs` that visits every state and asserts the row (all its menu buttons) is visible (bounding box inside the window, not covered: elementFromPoint at its centre is the row) â€” PASS for all.
3. Unit test for the layout condition; `npm test`, `npm run build`; shots of Video Advanced, Music Mix, fullscreen, 1024 wide (mirage); commit; report planning/reports/FIX-menu-row-always-visible.md.
