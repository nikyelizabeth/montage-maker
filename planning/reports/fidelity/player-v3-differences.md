# Player vs PlayerV3 (UX-player-full-studio-layout)

Board: planning/designs/concept/PlayerV3.png. App shots (1440x900): `player-app.png`, `player-app-panels.png`, `player-app-light.png`, `player-app-hc.png` in this folder. Composite: `player-vs-playerv3-side-by-side.png`.

| Area | PlayerV3 | App now | Fix / reason |
|---|---|---|---|
| Size | Full studio below the top bar | Docked player fills the area under the studio bar (inset 72 px top, 0 elsewhere), no 575 px floating panel | CSS `.player-dock:not(.player-launcher)` |
| Viewer | Large viewer, left | Viewer fills the left column | grid on `.player` |
| Playlist | Right column, thumbnails | Right 320 px column, 72x40 thumbnails, open by default when more than one item | grid; `showQueue` default |
| Transport | Bottom bar | Scrubber + controls under the viewer; controls wrap to a second row at 1440 px when the playlist is open | kept every existing control (never hide features) |
| Playlist subtitle (type, duration) | Shown | Not shown | No per-item type/duration data in the queue model |
| Chapter-coloured waveform, A-B waveform range, comments card, loudness card, compare A/B + share link header | Shown | Not built | Manager decision: stay hidden, never faked |
| Counter block, pills | Shown | Already done earlier | - |
| Detached window | n/a | Same grid layout; unchanged behaviour | - |

## UX-player-fidelity-shots evidence
- Shots (Mirage, Light, High-contrast) at 1366x768, 2560x1440, 3440x1440 and 1920x1080@150 %: `player-<theme>-<size>.png` in this folder. Script: `planning/app/checks/ux-player-fidelity-shot.mjs` (sizes as arguments, `WxH[@dpr]`; no env prefix needed). No horizontal overflow in any of the 12 (scrollWidth == innerWidth).
- The shot now ctrl-selects 4 library items; the queue reads "Queue · 4 items" in every shot.
- `--player-top: 72px` is correct: the studio bar bottom measures 73 px at 100 % and at 150 %, dock top is 72 px (1 px border overlap), so no measured value was needed.
- Side-by-side vs the board: `player-vs-playerv3-side-by-side.png` (1366x768 Mirage). Remaining differences are the ones in the table above (waveform, comments, loudness cards hidden by manager decision; playlist subtitles absent).
