# UX-registry-music-track-actions (audit F15, part 2) — Report
Agent: Claude
Result: partial

## What (checkpoint 1 done)
- Registered `music.muteTrack`, `music.soloTrack`, `music.armTrack`, `music.addGroupTrack`, `music.addReturnTrack` (src/shared/commands.ts; tiers + surfaces in commandOrganisation.ts; row in docs/spec/2026-11-03-ui-command-map.md). No default keys (G4). Ids follow `area.verb` (the first try `music.track.mute` failed the table-soundness test).
- New `src/renderer/src/components/music/useTrackCommands.ts` binds them. Mute/Solo/Arm act on the selected track (arrangement track pick, else the single picked mixer strip). Arm uses the same `stripArm` check and `audio.rec.track` call as the strip button, and does nothing when the track is locked, not audio, or has no input.
- Bound from `MusicWorkspace` (main window) and a small wrapper for the mixer pop-out in `ViewApp.tsx`.
- Mixer "Add group" / "Add return" buttons now call `runCommand`.
- Added non-reactive getters `pickedStrips()` (store/mixerSelection.ts) and `getRecStrips()` (store/recStrips.ts).
- Regenerated `test/fixtures/ui-feature-inventory.json` (`npm run ui:inventory`: 210 commands, "no missing menu items or shortcuts") and docs/MAP.md.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/commandSearch.test.ts`: tests 28, pass 28, fail 0.
- Full `npm test`, build and in-app shots NOT run this session.

## Codex decisions
- Per-strip Mute/Solo/Arm buttons keep acting on their own strip directly (`runCommand` takes no argument, so routing them through the selected-track commands would force a selection change on every click). The commands are for Ctrl K / menus / keys and act on the selection. Recorded in the command map as `direct` surfaces.

## Not done
- Checkpoint 2: Browser Back/Forward/Reload/New tab and Library selection actions as commands.
- Checkpoint 3: render Music transport button label/enabled state from `commandState`.
- Follow-up queued: planning/queue/3500a0c-UX-registry-music-track-actions-b.md.
