## STATE (updated 2026-11-09 by Claude)
Last commit: see CODEX-LOG.md line for UX-menu-row-owner-order-video-studios
Done: menu model (Trim/Timeline/Clip/Playback moved under Edit), commands.test, typecheck, npm test 2997/2996 pass 0 fail 1 skipped, build, harness shot read
Next action: none (qa:ui baselines for the menu row are in the follow-up report note)
Failing: none
Files in progress (uncommitted): none of this task

# Task

Status: done
Model: sonnet
Id: UX-menu-row-owner-order-video-studios
Release: 1.6.9
Lane: A
Size: small
Depends: none
Owns: src/shared/menuModel.ts (Video / Music Video menu sets only), native menu builder if separate, test/commands.test.ts, test/fixtures/ui-feature-inventory.json, planning/reports/UI-FEATURE-INVENTORY.md
Must-not-touch: command implementations, shortcuts, Music/Home menus

# Goal
Owner decision (CURRENT-RULES): the menu row is File Edit View Media AI Tools Window Help, always visible. Manager check 2026-11-09 00:28 (planning/app/shots/ops-musicvideo-mirage-1366x768.png): Video / Music Video studios show "File Edit Timeline Clip View Media AI Tools Window Help" â€” two extra top-level menus.
Move every Timeline and Clip item into the owner's row without losing any: make them submenus "Timeline â€º" and "Clip â€º" inside Edit (keep item order, shortcuts, enabled states and Ctrl K entries; same registry commands). No item may disappear; the inventory fixture must show the same command set, only new menu paths.
Shots: Video and Music Video at 1366x768 (mirage), Read them yourself; refresh only affected baselines with the reason.

## Platform fit
- Reuses: menu model, command registry
- Registers: none
- Specialised: Timeline/Clip submenus exist only in studios with a timeline
- Tests: commands.test + inventory fixture (same commands, new paths), typecheck, npm test, build
- New shared pattern?: no
- Workflow: editing via menus
- Priority tier: Secondary (menus)
- Map: menu paths for Timeline/Clip commands
- Deviations from the board: none (owner decision)
