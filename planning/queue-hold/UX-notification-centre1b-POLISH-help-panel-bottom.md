## STATE (updated 2026-11-13 by claude-opus)
Last commit: none
Done: none
Next action: cp1
Failing: none
Files in progress (uncommitted): none

# Task

Status: queued
Model: sonnet
Agents: claude
Id: UX-notification-centre1b-POLISH-help-panel-bottom
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-notification-centre1a
Owns: src/renderer/src/styles.css, planning/app/checks/ux-notification-centre.mjs, planning/reports
Must-not-touch: native/, src/main/, any baseline

## Goal
Visual polish leftovers from UIREVIEW-UX-notification-centre1a (last review round; no further UIREVIEW, self-review in the report). Board: planning/designs/concept/NotifyHelpV1.png.

## Platform fit
Reuses: existing side-panel CSS and tokens. Registers: nothing new. Specialised: none. New shared pattern: no.

## Checkpoints
1. (medium) When notifications are open, the Help, Tutorial and Assistant panels also stop at `bottom: 26px`. The `[data-notifications-open] .help-panel` rule in styles.css (around line 8851) sets top and right but not bottom. Add a check line in ux-notification-centre.mjs: the Help panel's bottom is at or above the status strip's top. Done when the check passes and the help-1440/1366 shots show the full status strip ("Esc closes", "CPU nn%").
2. (low) Panel widths about 430–440 at 1440 (min with 100vw, so it still fits at 1366); filter tabs as a pill group in the header. Done when side-by-side shots at 1440 and 1366 show no clipping.
3. (low) Coloured left bar only on export finished/failed cards; blue accent for update cards (tokens only). Done when visible in the all-1440 shot.
4. (low) Thinner or inset focus frame on the notifications panel; keep it visible. Done when visible in the dnd-1440 shot; the focus ring is still present.
5. Typecheck plus the FULL npm test (CSS change, manager rule 2026-11-10 00:50) before the commit. Check all themes per the all-themes rule.

## Manager decisions (made by UIREVIEW-UX-notification-centre1a)
- Keep the close (×) buttons on both panels (not in the board, but useful).
- "Open Jobs" relabel and Mark all read enabled iff unread are final; don't revert.
- Commit rule: one commit; subject ends with (<Agent>).
