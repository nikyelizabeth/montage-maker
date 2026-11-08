# UX-music-shell-bar
Agent: claude
Result: done

## What
Music Studio now uses the same studio bar as Advanced Video (menu row, then logo, Video/Music/Combined pill with Music active, centred project title and save status, page tabs Arrange / Mix / Edit, More). The old second row is not drawn for Music.

- `components/Header.tsx`: `musicBarOn` (view montage, studio music, flag on) draws `musicBar`; row 2 and the old studio switch/name are skipped.
- `components/music/musicViewMode.ts`: small store (`useMusicViewMode`, `setMusicViewMode`), still persisted under `mm.music.viewMode`, view state only.
- `components/music/MusicWorkspace.tsx`: reads the shared mode; the in-workspace Arrange/Mix/Edit control was removed (same `music-view-*` test ids now on the bar tabs).

## Evidence
- `npm run typecheck`: ok. `test/music-view-mode.test.ts`, `headerLayout.test.ts`, `brandAssets.test.ts`: 14 pass. `test/uiReachability.test.ts`: 4 pass.
- Full `npm test`: tests 2864, pass 2863, fail 0 (1 skipped). `npm run build`: ok.
- Harness `ux-music-views-shot.mjs` (rebuilt app, 1440x900): PASS arrange/mix/edit.
- Side by side: planning/reports/fidelity/music.png (app left, Main.png right); app shots music-view-{arrange,mix,edit}.png.

## Not done
- Theme chip (no theme command), Undo/Redo buttons in the bar (Edit menu and Ctrl Z remain), Library/Convert/Jobs/Browser/Save/Import via menus and Ctrl K only.
- Other Music regions (transport, arrangement, mixer) belong to later tasks.
- Manager sign-off pending.
