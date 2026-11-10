## STATE (updated 2026-11-10 by Claude)
Last commit: (this commit) UX-preview-overlays-off-frame
Done: F17 move preview tools + zoom cluster into header row; typecheck, full npm test (3215, 0 fail), build, 1366 shot
Next action: none, task done
Failing: none
Files in progress (uncommitted): none (other planning/* files were dirty on entry and are not mine)

# Task

Status: done
Model: sonnet
Id: UX-preview-overlays-off-frame
Release: 1.6.10
Lane: A
Size: small
Depends: none
Owns: files named in the audit evidence (minimal change), tests, shot script, planning/design/DESIGN-DECISIONS.md
Must-not-touch: shortcuts (G4), saved formats, native/

# Goal
UX audit (planning/reports/ux/UX-AUDIT-2026-11.md) F17: move T+/Add panel/Draw panel and zoom/fit clusters off the picture (Preview header row or hover-only). Read the audit row + evidence shots first; Read your own shots before done.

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
