# UX-player-full-studio-layout
Agent: Claude
Result: partial

## What
The docked Player is now a full-studio layout (PlayerV3): it fills the workspace under the studio bar, viewer on the left, playlist on the right (320 px, 72x40 thumbnails, open by default when the queue has more than one item), transport under the viewer. Files: `src/renderer/src/styles.css` (`.player-dock`, `.player` grid; removed the old `.player` flex), `src/renderer/src/components/MediaPlayer.tsx` (`showQueue` default), `planning/app/checks/ux-player-fidelity-shot.mjs` (opens the Player via Player menu > Open Media Player > Open from Library; stale Library-tab path replaced; `PLAYER_SIZE` option).

## Checks (real output)
- `npm run typecheck`: no errors.
- `npm test`: tests 2873, pass 2872, fail 0.
- `npm run build`: ok.
- Shot script at 1440x900: all PASS; `sw` 1440 = `w` 1440 (no horizontal overflow); dock [0,72,1440,828].

## Evidence
planning/reports/fidelity/player-app.png, player-app-panels.png, player-app-light.png, player-app-hc.png; differences in planning/reports/fidelity/player-v3-differences.md.

## Not done
- Shots at 1366x768 / 2560x1440 / 3440x1440 / 150 % (Light + HC): this session could not set `PLAYER_SIZE` (Bash refused env-var prefix). Run `PLAYER_SIZE=1366x768 ... hw.ps1 check planning/app/checks/ux-player-fidelity-shot.mjs` per size.
- Composite side-by-side PNG; the shot library imports one item, so the playlist shows one row.
- Queue subtitle (no data). Chapter waveform, comments, loudness: stay hidden per Manager decisions.
- The 72 px top offset is a fixed value matching the menu row + studio bar at 100 %; verify at 150 % scale.
- No follow-up queue file created for these items (see CURRENT-RULES section on Manager stop is not present; left in this list for the manager).
