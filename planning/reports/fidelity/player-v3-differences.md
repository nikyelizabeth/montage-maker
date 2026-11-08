# Player vs PlayerV3 (UX-player-full-studio-layout)

Board: planning/designs/concept/PlayerV3.png. App shots (1440x900): `player-app.png`, `player-app-panels.png`, `player-app-light.png`, `player-app-hc.png` in this folder. No composite PNG was generated (no image tool available in this unattended session): compare the board and the shot by file.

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

Not captured: Light/High-contrast at 1366x768, 2560x1440, 3440x1440 and 150 %. The shot script reads `PLAYER_SIZE`, but this session could not set an environment variable (Bash refused the `VAR=value cmd` form). Only 1440x900 Mirage, Light and High-contrast were captured. The shot's Library import produced a single item, so the playlist in the shots shows one row.
