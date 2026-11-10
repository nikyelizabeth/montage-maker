# Task

Status: queued
Model: sonnet
Id: UX-registry-music-transport-state
Release: 1.6.10
Lane: A
Size: small
Depends: UX-registry-music-track-actions-b
Owns: src/renderer/src/components/music/TransportBar.tsx, src/renderer/src/store/commandContext.ts (new), src/shared/commands.ts (CommandContext fields only), tests, docs/spec/2026-11-03-ui-command-map.md
Must-not-touch: shortcuts (G4), saved formats, native/

# Goal
Remainder of UX audit F15 (checkpoint 2 of UX-registry-music-track-actions-b): the Music transport buttons (Back to start, Record, Loop in/out) take their label/enabled state from `commandState`.

## Why it was not done
`commandState(def, ctx)` needs the `CommandContext` that only App.tsx builds (App.tsx ~1811). TransportBar.tsx (also used in the music pop-out window) has no access to it. Its enabled state also depends on local engine facts (`engineReady`, `canRecord`) that CommandContext has no field for.

## Checkpoints
1. Expose the latest CommandContext to the renderer through a small store (`store/commandContext.ts`: `setCommandContext`, `useCommandContext`), set from App.tsx; the music pop-out sets a minimal one. Add optional CommandContext fields `audioEngineReady` and `musicRecordable`, and NeedKeys `audio-engine` and `music-record-target` with disabled reasons. Done when: test/commands.test.ts + commandSearch.test.ts pass (incl. the new needs).
2. TransportBar renders the four buttons' enabled state and title from `commandState`. Done when: typecheck + commands tests + one Music shot read.

## Manager decisions
- No default shortcuts (G4). Per-row buttons keep direct handlers.
- Command ids stay `area.verb`.

## Platform fit
- Reuses: command registry, commandState
- Registers: none new
- New shared pattern?: yes, a command-context store; needs manager OK for the new pattern (small; read-only mirror of the App.tsx context).
- Map: regenerate ui:inventory and docs:map
