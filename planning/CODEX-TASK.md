## STATE (updated 2026-11-10 by Claude)
Last commit: (this commit) UX-registry-music-track-actions: track mute/solo/arm/add group/return as registry commands (F15)
Done: checkpoint 1
Next action: none here; checkpoints 2-3 moved to planning/queue/3500a0c-UX-registry-music-track-actions-b.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-registry-music-track-actions
Release: 1.6.10
Lane: A
Size: small
Depends: UX-registry-music-transport
Owns: files named in the audit evidence (minimal change), tests, planning/design/DESIGN-DECISIONS.md, docs/spec/2026-11-03-ui-command-map.md
Must-not-touch: shortcuts (G4), saved formats, native/

# Goal
Remainder of UX audit F15 (planning/reports/ux/UX-AUDIT-2026-11.md). The Music transport commands (`music.toStart/record/loopIn/loopOut`) are done (see planning/reports/UX-registry-music-transport.md).

## Checkpoints
1. Register `music.track.mute`, `music.track.solo`, `music.track.arm` and Add group/return; track buttons call `runCommand`. Done when: test/commands.test.ts + commandSearch.test.ts pass, command-map doc lists the ids, `npm run ui:inventory` regenerated.
2. Browser Back/Forward/Reload/New tab and Library selection actions as commands (Flexible; no default keys). Done when: same tests.
3. Render the Music transport buttons' label/enabled state from `commandState`. Done when: typecheck + commands tests + one Music shot read.

## Manager decisions
- No default shortcuts (G4). The Browser "Ctrl+N" text stays: BrowserView.tsx:815 does open a new Browser window on Ctrl+N inside the Browser.

## Platform fit
- Reuses: command registry, existing components
- Registers: registry entries only where missing
- New shared pattern?: no
- Map: regenerate ui:inventory and docs:map
