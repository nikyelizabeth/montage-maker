## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (UX-registry-music-transport)
Done: music.toStart/record/loopIn/loopOut registered + buttons via runCommand; inventory + MAP regenerated
Next action: none; remainder queued as 3500a0b-UX-registry-music-track-actions
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-registry-music-transport
Release: 1.6.10
Lane: A
Size: small
Depends: none
Owns: files named in the audit evidence (minimal change), tests, shot script, planning/design/DESIGN-DECISIONS.md
Must-not-touch: shortcuts (G4), saved formats, native/

# Goal
UX audit (planning/reports/ux/UX-AUDIT-2026-11.md) F15: register music transport + track actions (Record, Back to start, Loop in/out, Mute/Solo/Arm, Add group/return) and Library/Browser actions; buttons via runCommand; fix hand-written 'Ctrl+N' text. Read the audit row + evidence shots first; Read your own shots before done.

## Platform fit
- Reuses: command registry, existing components
- Registers: registry entries only where missing
- Specialised: per finding
- Tests: as named in the audit stub; typecheck, npm test, build; qa:ui touched rows only
- New shared pattern?: no
- Workflow: per finding
- Priority tier: per audit
- Map: regenerate ui:inventory
- Deviations from the board: Flexible; log in DESIGN-DECISIONS
