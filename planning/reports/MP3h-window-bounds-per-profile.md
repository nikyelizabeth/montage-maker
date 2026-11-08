Task: MP3h-window-bounds-per-profile · Result: partial (code, tests and commit done; in-app checks not run)

Changes:
- `src/shared/playerBounds.ts` (new): pure `parsePlayerBounds`, `serializePlayerBounds`, `restoreBounds(saved, displays, editorArea)`. Reuses `matchDisplay`/`DisplayInfo` (windowState.ts) and `clampBounds` (workspace.ts). Handles removed monitor (falls back to the editor's display), moved monitor, changed display id (matched by size and scale), scale-factor change (DIP size rescaled), tiny/huge values, corrupt JSON.
- `src/main/playerWindow.ts`: reads and writes `player-window.json` in the profile's userData with `writeAtomic` (same convention as `window-state.json`). Saves debounced on move/resize, immediately on moved/resized/maximize/fullscreen changes and on close. Restores maximised/fullscreen. New `resetPlayerWindow()`. Test hook: `MONTAGE_TEST_DISPLAYS` (JSON display list), honoured only when `MONTAGE_USER_DATA` is set.
- `src/main/index.ts`, `src/main/windows.ts`, `src/preload/index.ts`: `player:resetWindow` IPC (allowed for the player role), and `persist` hook = not a guest and not a decoy session.
- `MediaPlayer.tsx`: "Reset player window" entry in the Actions menu (detached window only).
- `test/playerBounds.test.ts` (new): 11 tests.

Commits: 0d63365 Player 1.6.4: MP3h-window-bounds-per-profile saved player window size and position per profile

Checks: `npm run typecheck` clean. `test/playerBounds.test.ts` 11/11. Full `npm test`: 1816 tests, 1815 pass, 0 fail (one not counted as pass, apparently skipped).

Agent findings: none consulted.

Deviations / open questions:
- Docked player size: not saved. The docked layout stores no player size of its own, so per the task it is skipped.
- Profile separation comes from the per-profile userData folder; no data is shared. Only numbers and flags are stored, nothing about the media. Guest and decoy sessions neither read nor write the file.
- HANDOFF/CHECKLIST were not updated (the task does not ask for it).
- On a scale-factor change the saved DIP size is rescaled (old scale / new scale) to keep the physical size. Easy to drop if you prefer plain DIP.

In-app checks: none run (not done in this unattended run). The code paths are covered only by the unit tests.

Manual checks needed:
- Open the detached player, move and resize it, close it, reopen it: it should return to the same place and size.
- With a second profile, confirm it opens at the default place and size and keeps its own bounds.
- Actions menu → "Reset player window": the window returns to the default.
- With a monitor unplugged (or `MONTAGE_TEST_DISPLAYS` set in an isolated instance), the player opens on the editor's display.
