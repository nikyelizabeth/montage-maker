Task: HM1-home-media-player-tile · Result: done

Changes:
- `src/shared/startup.ts`: new Home "Media Player" tile (Tools group, next to Split / Trim) running `player.open`.
- `src/shared/commands.ts`, `store/menuItems.ts`, `App.tsx`: command `player.open` "Open Media Player" (Command Search; needs only `unlocked`).
- `src/shared/playerRecents.ts` (new): pure recents rules (newest first, de-duplicated, max 8, never `mmlib:` or protected paths).
- `store/player.ts`: start-panel flag + in-memory recents; recorded when something is played; protected items dropped when a protected area locks; forgotten on app lock.
- `components/PlayerDock.tsx`: start panel (Open file(s)…, Open from Library…, Recent list, close/Esc). It reuses the existing file picker, Library picker and `openPlayer`.
- `App.tsx`: Library picker for the panel. `styles.css`: panel styles using theme tokens.
- `docs/spec/2026-11-03-ui-command-map.md`: lists `player.open`.
- `test/homePlayerTile.test.ts` (new, 3 tests); `planning/app/checks/hm1-run.mjs` (in-app check, planning/ is gitignored).

Commits: 0c9bab1 UI 1.6.2: HM1-home-media-player-tile Home Media Player tile

Checks: `npm run typecheck` clean. Full `npm test`: 1827 tests, 1826 pass, 0 fail (the one remaining test is skipped). `npm run build` OK.

Deviations / open questions:
- The Home screen (HubView) had no player tile, and the MP-1 design said "no recent list". I implemented the recents as session-only and in memory (nothing written to disk, cleared on lock, no protected, locked, hidden or decoy items). They are empty on a fresh start and until something is played. If persistent recents across restarts are wanted, that needs its own design with the privacy rules.
- The start panel is a small floating panel in the player dock, not a full empty player view.
- No separate theme screenshots; the panel uses theme tokens only. Only the default theme was looked at.
- HANDOFF/CHECKLIST not updated (the task did not ask for it).

In-app checks (fresh instance, 5120x1440 window, `planning/app/checks/hm1-run.mjs`):
- PASS Home shows the Media Player tile — `planning/app/shots/165-hm1-home.png`
- PASS tile opens the start panel with Open file(s)… and Open from Library…; focus on Open file(s) — `planning/app/shots/165-hm1-launcher.png`
- PASS close returns to Home, no Continue tile, so no project was created — `planning/app/shots/165-hm1-back.png`

Manual checks needed:
- Open file(s)… on a real file (native dialog): it plays, then closing returns to Home; the file shows under Recent when the panel is reopened.
- Open from Library… with real Library items; confirm nothing from a locked area appears in Recent after locking.
- Keyboard: Tab to the tile, Enter, Esc closes the panel. Check the other themes and 1280x720 / 1920x1080.
