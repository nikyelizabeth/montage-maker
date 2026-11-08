# UX-player-studio-polish
Agent: Claude
Result: done

## What
- CP1: while the docked player has an item, the Header shows a Player studio bar (`playerBar` in Header.tsx): "● Player studio ▾" picker, the item's display name + Saved, "Compare A/B" (runs `player.compare`, hidden for audio). No Video edit actions. Share review link: MISSING (no feature, no task).
- Display name: `displayTitle()` in src/shared/player.ts never shows a content-hash file name ("Untitled video/audio/picture/GIF"); used in the player head, info, queue rows and the studio bar. Test added in test/player.test.ts.
- CP2: transport = prev / pink play / stop / next, frame step, Queue, Mirage counter (TIMECODE + DURATION, 22 px counter font, pink / light pink), speed pill, A-B pill, subtitle pill, volume on the right. In / Out / Clear / Norm / Loop / Fit / zoom / Compare / fullscreen are a compact muted icon group (class `player-tool`, still all buttons with the same aria-labels). Shuffle / Repeat all are buttons in the playlist header (and in the tool group while the playlist is hidden).
- CP3: one 320 px column: "Playlist N items" header with Shuffle / Repeat / Clear, rows with thumbnail, name, sub-line (type · resolution for the playing item, otherwise type · FORMAT) and duration (playing item only: no per-item duration is known for the others, none is faked). Info is a collapsible card at the bottom of the column (shown beside the stage only when the playlist is hidden).
- CP4: MISSING. MediaPlayer has no audio peaks, so no waveform strip and no chapter colours (no markers either). Not faked.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/player.test.ts`: 17 pass (before adding the new test); full suite (dot reporter, whole `test/*.test.ts test/*.test.tsx test/ui/*.test.ts`): exit 0, no failures printed after fixing two findings of my own change (colour fallback in appearance.test, raw-control allowlist in test/ui/qaUi.test, fixed by using `--accent-fg` and the shared `Button`).
- `npm run build`: ok.

## In-app checks
planning/app/checks/ux-player-fidelity-shot.mjs 1440x900 and 2560x1440: all PASS, no horizontal overflow.
Shots: planning/reports/fidelity/player-{mirage,light,hc}-{1440x900,2560x1440}.png; side by side with PlayerV3: planning/reports/fidelity/player.png.

## Notes / deferred
- Library items show the same title ("Untitled video") in the demo profile because their stored name is a hash; the real original name is not available to the player. Follow-up idea: pass the Library title into the queue (not done, outside this task's files).
- Gate checklist (Player): studio bar, counter, transport, playlist, info card done; waveform MISSING; Share review link MISSING.
