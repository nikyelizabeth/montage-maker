Task: T30-reverse-playback · Result: done (Reverse shipped)

(Supersedes the earlier blocked attempt, whose only gap was the missing gop12 clip.)

## Changes
- `src/shared/transport.ts`: `reverseSkipped`, `frameAt`.
- `src/renderer/src/preview/decoders.ts`: `VideoPool.dir`; backwards the elements never play natively (paused and seeked per frame, one seek in flight, frames dropped when behind).
- `src/renderer/src/preview/backgrounds.ts`: `setTransport(rate, dir)` (backdrop videos follow rate/dir; they were never told the rate before).
- `src/renderer/src/preview/engine.ts`: `playReverse()`, `setDir()`; Play always forwards; Stop resets direction; no stall-pause or "buffering" while reversing; `skipped` in state; music already silent when dir != 1.
- `src/shared/uiSync.ts`, `store/uiSync.ts`, `store/viewUi.ts`: `reverse` command, `skipped` in `UiClock`; the editor now sends a clock message at once when play/pause, rate or direction changes (before: a Pause inside the 100 ms throttle never reached the pop-out, which kept showing "playing").
- `components/TransportBar.tsx`, `PreviewPlayer.tsx`, `TimelineView.tsx`, `styles.css`: Reverse button (pressed state) + "Reverse" / "Reverse (frames skipped)" readout.
- `test/transport.test.ts`: reverse command, helpers, Clock reverse/re-anchor (10 tests).
- Docs: HANDOFF, CHECKLIST (C2b), plan "Changes during build" (numbers).

## Commits
- 4224ed7 TSM: reverse playback (proxies, seek-per-frame, muted; Reverse control docked and detached)

## Checks
- typecheck clean; `transport.test.ts` 10/10; full `npm test` 846/846; `npm run build` clean.

## Step 1 measurements (gop12 proxy-style clip, `planning/app/checks/t30-01-gop12.js`)
- Seek to exact frame time f/30: ~1/3 of frames one frame early (hist 0:194, -1:102 at 1x). Confirmed by eye, not rounding: `shots/t30-02-eye.png` (want 101 shows 100, want 61 shows 60).
- Seek to mid-frame (f+0.5)/30 (what `decodeTime` already does): 25/25, 72/72, 296/296 exact at 0.25x/0.5x/1x; ~100 seeks/s at 1x (30 needed). Proxies pass, so step 2 was done; no WebCodecs needed.

## Agent findings
none consulted.

## Deviations / open questions
- The test instance's default data was locked; used `start.ps1 -Fresh` (README rule) and the app's demo project (5 videos, proxies ready) since no scripted import route exists from the editor window.
- The lost-Pause bug in pop-outs was found in-app and fixed (affects forward play too).
- `cdp.mjs` targets the first page: after popping out it may hit the pop-out; used `eval-target.mjs index.html` for the editor.
- Odd, not investigated: one `seek(20)` via `eval-target index.html` while the Timeline was popped out returned time 0.

## In-app checks
- PASS docked reverse: clock falls at real time (1.806 s in 1.807 s wall), no element plays natively, deck times follow the clock within a frame (1.833 vs 1.802), pause settles exactly, Play after reverse runs forwards, from 0 reverse starts at the end, Stop resets to forward/1x/0. `planning/app/shots/t30-06-reverse.png`, `t30-07-docked.png`, `t30-09-docked-reverse.png` (first-run wizard / Tutorial panel covered the Preview image; the Timeline toolbar with active Reverse is visible).
- PASS detached Timeline: Reverse from the pop-out moves the editor clock, pop-out shows pressed Reverse + badge + moving playhead; 5 reverse/pause cycles at different phases all end paused in the pop-out. `planning/app/shots/t30-18-detached-reverse.png`.
- Not shown: "frames skipped" never triggered (one panel, fast seeks).

## Manual checks needed
- Look at the Preview picture while reversing a project with several panels (4-9) of long clips: smooth? "Reverse (frames skipped)" appears only if it falls behind.
- Confirm no sound plays in reverse and that music resumes normally on Play.
- Reverse at 0.25x / 0.5x / 2x on your own footage (rates above 1x intentionally skip frames).
