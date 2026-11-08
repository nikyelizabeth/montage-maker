# Concept mockups (owner-approved 2026-11-07) - visual targets

Rendered from the concept canvas https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG (the .dc.html sources are next to each PNG).
These PNGs are the binding visual targets for 1.6.8 mockup-fidelity tasks (3444a-f). Agents compare real harness screenshots
against them side by side.

| PNG | Screen |
|---|---|
| HomeV2.png | Home (customizable, Music producer preset, Ctrl K open) - THE Home target |
| HomeCompact.png | Home at 1366x768 with taskbar |
| Home.png | Earlier Home (reference only) |
| Login.png | Login / profile picker |
| Onboarding.png | First-run onboarding -> Hub |
| Main.png | Music Studio (DAW) - VERSION 2 (v2), the layout target |
| VideoEditor.png | Video Studio (Advanced mode) - VERSION 2 (v2), the layout target |
| Combined.png | Combined Studio (music video) - VERSION 2 (v2), the layout target |
| LogoLockup.png, LogoOptical.png | Logo, wordmark and optical sizes |
| Documents.png | Documents studio (target for 3444f) |
| Browser.png | Browser studio, Private Browsing (3444f) |
| Player.png | Player studio (3444f) |
| Live.png | Live studio (switcher, scenes, mixer) - future, 1.7.0 plan |
| Image.png | Image studio - future, Image Studio plan |
| Sheets.png | Sheets studio - future, 1.8.25 |
| Stage.png | Stage studio show mode - future, 1.8.26 |
| Lighting.png | Lighting studio - future, 1.8.27 |
| DJ.png | DJ studio - future, 1.8.28 |

Rule: build the look exactly; never fake data. A lane/control whose feature is not built yet (e.g. suggested cuts, transcript,
chord detection, review pins) is simply not shown until its task lands; everything that exists must look like the mockup.

## Version note (owner 2026-11-07 18:17 PT)
Music (Main.png), Video (VideoEditor.png) and Combined (Combined.png) are VERSION 2 and stay the binding layout targets. MainV3.png, VideoEditorV3.png, CombinedV3.png and HomeV3.png are the same v2 screens plus only the shared shell from 3444a2 (real Mirage logo instead of the old gradient square, studio picker pill, Search Ctrl K, status strip). Use v2 for everything inside the window and V3 for the top bar and status strip.

## Other studios, VERSION 2 (owner 2026-11-07 18:21 PT)
DocumentsV2, BrowserV2, PlayerV2, LiveV2, ImageV2, SheetsV2, StageV2, LightingV2 and DJV2 (.png + .dc.html) are the newest targets for those studios: the v1 board plus the improvements from ADDENDUM-STUDIO-CONSISTENCY drawn in (Suggesting banner + follow-playback card; Send to project menu; Compare A/B split + comment pins; Safe scene + Replay; crop guides; schedule Gantt; rehearsal line hiding + cast/props; cue timeline under the stage plot; set energy curve). For layout and existing features use V2; the extra features appear only when their task lands (never fake data).

## VERSION 3 = newest (owner 2026-11-07 18:28 PT)
<Studio>V3.png for all 13 screens is the newest target: v2 layouts with panels docked properly (no floating cards except menus) and the round-2 features. Music/Video/Combined: v2 still defines everything inside the window; V3 adds the shell + round-2 items. Features only appear when their task lands.

## VERSION 4 (owner 2026-11-07 18:33 PT)
<Studio>V4.png = V3 + round-4 feature placements + studio accent line/glow under the top bar (2 px gradient in the studio colour, faint radial wash). The accent line/glow is part of the shared shell (3444a2) and applies now; round-4 features appear only when their tasks land. Layout targets otherwise unchanged (v2 inside Music/Video/Combined, V3 elsewhere).

## VERSION 5 (owner 2026-11-07 18:33 PT)
<Studio>V5.png = V4 + the round-5 visual pass (see ADDENDUM-STUDIO-CONSISTENCY round 5). Newest boards; 1.6.8 fidelity still targets v2 (Music/Video/Combined) / V3 shell; V5 visuals land in 1.6.9 (3465b).

## VERSION 6 (owner 2026-11-07 18:43 PT, from reference screenshots)
LightingV6.png (design view) + LightingLiveV6.png (live view) and DJV6.png replace earlier Lighting/DJ boards. MainV6.png = MainV5 + Master assistant (1.6.12).
ImageV6.png (owner 18:57 PT) replaces earlier Image boards.

## VERSION 7 (owner 2026-11-07 19:08 PT)
LiveVisualsV7 (Live: Visuals/VJ tab), LightingConsoleV7 (Lighting: Console tab), StageShowV7 (Stage: Show control tab), MusicChannelV7 (Music: Channel view). Extra tabs/views alongside the V6 boards.

START HERE: INDEX.md lists every board and which one to build from for each screen.
