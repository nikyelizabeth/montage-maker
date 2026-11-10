## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (UX-registry-music-track-actions-b)
Done: checkpoint 1 (browser + library commands)
Next action: none; checkpoint 2 moved to queue/3500a0d-UX-registry-music-transport-state.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-registry-music-track-actions-b
Release: 1.6.10
Lane: A
Size: small
Depends: UX-registry-music-track-actions
Owns: files named in the audit evidence (minimal change), tests, planning/design/DESIGN-DECISIONS.md, docs/spec/2026-11-03-ui-command-map.md
Must-not-touch: shortcuts (G4), saved formats, native/

# Goal
Remainder of UX audit F15 (planning/reports/ux/UX-AUDIT-2026-11.md). Done so far: Music transport commands and track mute/solo/arm/add group/add return (see planning/reports/UX-registry-music-track-actions.md).

## Checkpoints
1. Browser Back/Forward/Reload/New tab and Library selection actions as registry commands (Flexible; no default keys; ids `area.verb`). Done when: test/commands.test.ts + commandSearch.test.ts pass, command-map doc lists the ids, `npm run ui:inventory` and `npm run docs:map` regenerated.
2. Render the Music transport buttons' label/enabled state from `commandState` (TransportBar.tsx). Done when: typecheck + commands tests + one Music shot read.

## Manager decisions
- No default shortcuts (G4). Browser "Ctrl+N" text stays (BrowserView.tsx:815).
- Command ids must be `area.verb` (two parts): `music.track.mute` fails the table test.
- Per-row buttons that target their own row keep direct handlers; commands act on the selection.

## Platform fit
- Reuses: command registry, existing components
- Registers: registry entries only where missing
- New shared pattern?: no
- Map: regenerate ui:inventory and docs:map
