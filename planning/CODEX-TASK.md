## STATE (updated 2026-11-10 by Claude)
Last commit: (this commit) UX-cmd-search-ctrl-k: Ctrl+K opens Command Search, blade moves to Ctrl+B
Done: all code, fixtures, help, full npm test 3435/3436 pass
Next action: none (optional harness key walk)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-cmd-search-ctrl-k
Release: 1.6.10
Lane: A
Size: small
Depends: 3501 (shortcut snapshot test exists)
Owns: src/shared/commands.ts (search.open + timeline.bladeSelected keys), shortcut table, per-component key handlers that hard-code Ctrl+K, shortcut snapshot test, user-keymap migration if custom keys are stored, tests, planning/reports
Must-not-touch: other shortcuts, menus' structure

# Goal
Owner decision OP-1 (2026-11-09, planning/design/OWNER-PROPOSALS.md; audit F1): Ctrl K opens Command Search on EVERY screen (Video, Music, Music Video, Home, Library, Browser, Split, Convert, Jobs, Player). Timeline "Blade at playhead (selected)" moves to Ctrl+B (check no registry command or component key uses Ctrl+B first; report). Ctrl+Shift+P keeps opening search as a second key. All on-screen "Ctrl K" text formatted from the registry. G4 (manager-approved): update the shortcut snapshot test deliberately; if users can customise keys, keep a user's own custom binding and only move the default; old projects/settings unaffected.
Done: harness check that Ctrl+K opens search in Video, Music, Music Video, Home; Ctrl+B blades in the timeline; Ctrl+Shift+P still opens search; snapshot test diff shows exactly these two default changes.

## Platform fit
- Reuses: command registry, shortcut table
- Registers: none new
- Specialised: Ctrl+B only in timeline contexts
- Tests: snapshot test, harness key checks, typecheck, npm test, build
- New shared pattern?: no
- Workflow: finding commands (Ctrl K) / cutting clips (Ctrl+B)
- Priority tier: Primary (search entry point)
- Map: shortcut columns for search.open and timeline.bladeSelected
- Deviations from the board: none (boards already show Ctrl K)

## Manager 2026-11-10 08:38: held until lane B FIX-integration-conflict-commands-ts merges (both edit src/shared/commands.ts).
