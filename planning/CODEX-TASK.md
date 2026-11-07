## STATE (updated 2026-11-07 by Claude)
Last commit: (cp1 commit, see git log) 1.6.8 UX-studio-organization-pass-b cp1: Browser and Player menus
Done: cp1 (Browser + Player menus in menuModel.ts, inventory regenerated, commands/uiReachability/nativeMenu/menuItems/playerKeys tests pass, typecheck clean)
Next action: cp2 - group Convert/Jobs/Player/Browser toolbars (primary/secondary/advanced) with shared Toolbar/Section; Convert checkbox labels >= 20 px.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-studio-organization-pass-b
Release: 1.6.8
Lane: A
Size: large
Depends: UX-studio-organization-pass
Owns: src/renderer (Convert, Jobs, Player, Browser UI), src/shared/menuModel.ts, test/, planning/app/checks/, docs/help/
Must-not-touch: native/ audio callback code, export pipeline behaviour

## Goal
Finish what UX-studio-organization-pass left (its Settings search is done, commit see its report). Read planning/reports/UX-studio-organization-pass.md and planning/reports/UI-AUDIT.md section 2 first.

## Manager decisions (already made)
- Live, Capture, Image and Documents studios do not exist as views yet (UI-AUDIT section 2): nothing to organize; they are covered when they are built. Do not stub them.
- Settings = the existing Preferences dialog with a search box and ten sections (src/shared/settingsSections.ts). Keep it a dialog.
- No menu or command is removed; new menus only add entries (aliases keep old paths).

## Checkpoints
1. Browser menu (new window, private window, Private Browsing toggle, History) and a Player menu/submenu (Playback / Audio / Compare / Marks / Send-to) in src/shared/menuModel.ts; same command ids and shortcuts. Done when the reachability test from 3435f3 passes and the "Hidden / undiscoverable" Player and Browser counts in UI-FEATURE-INVENTORY.md drop.
2. Convert, Jobs, Player, Browser: group toolbar by workflow (primary / secondary / advanced) using shared Toolbar/Section components; Convert checkbox labels at least 20 px high. Done when typecheck and the touched tests pass and design:check stays clean.
3. Efficiency: five most common jobs per surface, clicks before/after in the report (never more than before).
4. Harness screenshots of Settings (search with a hit and no hit), Convert, Jobs, Player, Browser at 1366x768, 1920x1080, 2560x1440 and 150% scale, Mirage + Light; copy 1-2 per area into docs/help with `npm run help:shot`; add a short Settings search line to the help page.
5. Report planning/reports/UX-studio-organization-pass-b.md, add new features to UI-FEATURE-INVENTORY.md, Status: done.
