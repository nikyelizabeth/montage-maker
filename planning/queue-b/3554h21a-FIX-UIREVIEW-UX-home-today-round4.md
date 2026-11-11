# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-UX-home-today-round4
Release: 1.6.11
Lane: B
Size: small
Depends: UIREVIEW-UX-home-today-round4
Owns: src/shared/weekActivity.ts, src/shared/resumePosition.ts, src/shared/projectHealth.ts, src/shared/hubToolPins.ts, src/shared/homeLayout.ts, src/renderer (HubView, HubRecentCard, Home-related App wiring and stores), src/renderer/styles (Home sections only), test/ files for these modules, planning/app/checks/ux-home-today-round4.mjs, planning/reports/FIX-UIREVIEW-UX-home-today-round4.md, docs/MAP.md
Must-not-touch: project format, native/, planning/reports/fidelity/SIGNOFF.md, baselines

## Goal
Fix the differences found in planning/reports/UIREVIEW-UX-home-today-round4.md (read its table first).

## Checkpoints
1. Help text: remove the TOOLS paragraph and the Storage "Clean-up never deletes..." paragraph from the Home body; put both behind a small "?" popover (shared component) per CURRENT-RULES "Help text stays out of the way". Done when: the harness finds no `.hub-hint`-style paragraph there and the "?" popover opens with the text.
2. Duplicate controls: Library and Jobs open from one place each. Drop the separate "★ Library ★ Jobs" pinned strip and show pinned tools first inside the single tools grid (stars stay as the pin toggle), or remove the right-column duplicates; record the choice in the report. Pin/unpin goes through one command in src/shared/commands.ts (add if missing). Done when: a harness count shows one visible entry point per page and Ctrl K lists the pin command.
3. Health badge vs type chip: place the health badge so it never covers the type chip (stack or move to the card footer) and show the type label top-left like the board. Done when: re-shoot shows both visible, no clipped sliver.
4. Tools grid: equal-width tiles, aligned rows at 1440 and 1366 (low). Thumbnail fallback gradient when no art (low).
5. Re-shoot with a stored resume position and a Continue hero (seed it in the fixture): Read the new shot and HomeV7.png, compare, update the difference table in the report. Add a keyboard Tab-walk check across Create, Recent, Tools, Today.
6. Run typecheck and the tests for the touched modules; full `npm test` before the last commit if CSS changed (manager rule 2026-11-10).

## Review
A new review `3554h21b-UIREVIEW-UX-home-today-round4` must follow this fix (review-loop cap: one fix round; anything left goes to queue-hold).

## Manager decisions
- Never invent weekly/health numbers; mode badges stay hidden until modes exist; resume/week/pins stay in UI prefs only.
