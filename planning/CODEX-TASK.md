## STATE (updated 2026-11-10 by claude-opus)
Last commit: 4e39c802 UX-player-real-page: the Player is a real page; floating player only for queue actions (OP-2, F12) (claude-opus)
Done: Player page in nav store + empty state; pill/Home tab "Player"; Play opens the page; float only for Play next/Add to queue, never follows; tests; harness shots 1366/1440; help page; UIREVIEW queued (3511a)
Next action: none (task done); runner picks the next queue file
Failing: full npm test: test/studioNav.test.ts:125 "no DAW command is registered before it works" (pre-existing since F15 registry commits; queued 3511b-FIX-studioNav-music-command-allowlist)
Files in progress (uncommitted): none of mine (pre-existing dirty planning/ paths left untouched; planning/app/checks/ux-player-real-page-probe.mjs untracked, listed under Manager: delete)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UX-player-real-page
Release: 1.6.10
Lane: A
Size: medium
Depends: none
Owns: Player page/view wiring, page selector + Home Player tab handlers, PlayerDock (floating player scope), navigation store entry for 'player', tests, shot script
Must-not-touch: playback engine, media formats, other pages
Output: 4e39c802

# Goal
Owner decision OP-2 (2026-11-09; audit F12): Player from the page selector or Home's Player tab opens the Player PAGE (full page, its own empty state: Open fileâ€¦, From Library, Recent) and the left pill says "â— Player â–¾". The small floating player remains ONLY for "play next / add to queue" from other pages, closes with âœ•, and never follows the user onto Jobs/Split/Convert/Home by itself. Board: planning/designs/concept/PlayerV3.png (if present) for the page look.
Then a UI review: queue 3511a-UIREVIEW-UX-player-real-page from planning/templates/UIREVIEW-TEMPLATE.md.

## Platform fit
- Reuses: navigation store, page list, PlayerV3 page, PlayerDock
- Registers: none new (player.open command opens the page)
- Specialised: floating player for queue actions only
- Tests: navigation unit tests (player is a page), harness shots of Player page (empty + playing) and of the floating player from Library at 1366/1440; Read them
- New shared pattern?: no
- Workflow: play media without a project
- Priority tier: Primary (page)
- Map: player rows
- Deviations from the board: none
