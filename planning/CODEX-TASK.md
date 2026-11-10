## STATE (updated 2026-11-10 by Claude)
Last commit: (this commit) fix lint:boundaries: music track command bindings moved to store/musicTrackCommands.ts
Done: checkpoint 1; autocheck lint:boundaries fix (typecheck ok, boundaries ratchet ok, commands+commandSearch tests 28/28 pass)
Next action: none here; checkpoints 2-3 moved to planning/queue/3500a0c-UX-registry-music-track-actions-b.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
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


## Runner automatic check FAILED (2026-11-10T08:33:16)
After commit(s) fb8e34f..8c946e4: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261110-083312.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

