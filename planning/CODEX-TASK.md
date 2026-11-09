## STATE (updated 2026-11-09T10:15 by claude-opus)
Last commit: (this commit) ARCH-navigation-store CP3 report
Done: CP1, CP2 (code 0a2ddb45, in-app checks 317cc4ba ALL PASS), CP3 (report with transition table; qa:ui pr A/B = identical to pre-refactor build)
Next action: none (task done)
Failing: none from this task (qa:ui pr 140 pre-existing visual drift rows, follow-up 3495zbbb)
Files in progress (uncommitted): none

# Task

Status: done
Output: 0a2ddb45, 317cc4ba, report commit
Model: opus
Agents: claude-opus
Id: ARCH-navigation-store
Release: 1.6.9
Lane: A
Size: large
Depends: none
Owns: src/renderer/src/navigation/ (new), App.tsx (navigation wiring only), Header.tsx/HomeTopBar.tsx/BrowserView.tsx/menu builders (call sites only), tests
Must-not-touch: visible UI (no design change), native/, project format, security code

# Goal
Owner 2026-11-08 17:34 PT approved. Today's bugs (studio tabs not leaving Library/Browser, page selector different per bar) came from page/studio state being changed in many places in App.tsx. Create ONE navigation module (src/renderer/src/navigation/): a typed state {page, studio, studioView} + actions (openPage, openStudio, setStudioView, back) + selectors; feature-flag aware (Music behind musicStudio). Every bar, menu, command, shortcut and Home card calls these actions; nothing else sets view/studio state.
## Checkpoints
1. Module + unit tests for EVERY transition (each page â†’ each studio, studio â†’ each page, Player window case documented).
2. Replace all call sites (Grep setView/setStudio/switchStudio/onView); App.tsx keeps only rendering by state. Re-run planning/app/checks/fix-library-nav-inapp.mjs and ux-menu-row-everywhere.mjs: ALL PASS.
3. Report planning/reports/ARCH-navigation-store.md with the transition table.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole. Pure restructuring: NO visible change. Done-when always includes: `npm run typecheck`, `npm test`, `npm run build`, and a pr qa:ui run (background + `node planning/app/wait-qa-ui.mjs <ISO>`) with 0 new visual differences versus the committed baselines (any diff = a bug in the refactor; never refresh baselines here). Commit after each checkpoint; if more remains, queue `<prefix>a-...` right after this file (same Model/Agents lines).
