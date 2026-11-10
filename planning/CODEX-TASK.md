## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (UX-music-edit-layout-density)
Done: F11 auto-collapse, F22 mix strip width, unit test, full npm test
Next action: none; harness shots at 1366/1920 left to the UIREVIEW
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-edit-layout-density
Release: 1.6.10
Lane: A
Size: small
Depends: none
Owns: files named in the audit evidence (minimal change), tests, shot script, planning/design/DESIGN-DECISIONS.md
Must-not-touch: shortcuts (G4), saved formats, native/

# Goal
UX audit (planning/reports/ux/UX-AUDIT-2026-11.md) F11 + F22: Music lower editor sized by content at 1366; Mix strips use the width at 1920 (master at right edge). Read the audit row + evidence shots first; Read your own shots before done.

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
