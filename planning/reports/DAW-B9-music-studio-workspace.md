Task: DAW-B9-music-studio-workspace · Result: blocked (needs a decision; no code changed)

## Changes
- none. Blocked before implementation: see Deviations.

## Commits
- none

## Checks
- not run (no code changed).

## Agent findings
- none consulted.

## Deviations / open questions
1. Id conflict: TASK asks for `arrangement`, `transport`, `mixerLite`. `src/shared/workspace.ts` reserves `arrangement` and `musicMixer` (no `transport`, no `mixerLite`). Decision needed.
2. Enabling a registry kind requires its window content in `ViewApp`; that is most of the task.
3. Scope is larger than one unattended run (arrangement with drag/trim/snap/undo, transport, mixer-lite, inspector kinds, shortcut scope, preset, responsive in-app checks).
4. "Task 3250" (snap grid) is not in `planning/queue/`; `3250-DAW-B4-timebases-tempo-map.md` is only named in the traceability doc. Confirm the snap module exists.
5. `builtin-music-studio` in `src/shared/workspacePreset.ts` has an empty `windows` list; `musicStudio` flag is off.

Suggested split: B9a registry + preset + transport window; B9b arrangement; B9c mixer-lite; B9d inspector kinds + shortcuts; B9e tests and in-app checks.

## In-app checks
- none

## Manual checks needed
- Decide deviation 1; confirm deviation 4.
