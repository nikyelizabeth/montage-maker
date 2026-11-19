# Concept boards — index (owner-approved, 2026-11-07)

Every board on the concept canvas (https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG) is in this folder as `<Name>.png` (render) + `<Name>.dc.html` (source). `canvas.json` is the canvas layout. 111 boards (2026-11-19, CE-entry-points-design: 111 .dc.html = 111 .png = 111 canvas.json boards). Verified byte-identical to the canvas sources on 2026-11-07 19:16 PT.

## Which board to build from (latest first)

| Screen | Build target now (1.6.8) | Newest board (future releases) | Extra tabs / views |
|---|---|---|---|
| Home | HomeV2 (+ shell from HomeV3) | HomeV7 (= HomeV6 + mode badges + storage card; layout and Document card unchanged) | HomeCompact (1366x768) |
| Login / Onboarding | Login, Onboarding | — | — |
| Music | Main (v2) + shell from MainV3 | MainV6 (master assistant) | MusicChannelV7 (Channel view) |
| Video | VideoEditor (v2) + shell from VideoEditorV3 | VideoEditorV5 | — |
| Combined | CombinedV5 (owner 2026-11-08 02:20 PT: switched from Combined v2) | CombinedV5 | — |
| Documents | DocumentsV3 | DocumentsV5 | — |
| Browser | BrowserV3 | BrowserV5 | — |
| Player | PlayerV3 | PlayerV5 | — |
| Live | (not built yet) | LiveV6 (switcher) | LiveVisualsV7 (Visuals/VJ) |
| Image | (not built yet) | ImageV6 | — |
| Sheets | (not built yet) | SheetsV5 | — |
| Stage | (not built yet) | StageV5 (script) | StageShowV7 (Show control) |
| Lighting | (not built yet) | LightingV6 (Design) | LightingLiveV6 (Live), LightingConsoleV7 (Console) |
| DJ | (not built yet) | DJV6 | — |
| Media tools (Convert + Trim/Split) | MediaToolsV1 (1.6.10, 3554i) | MediaToolsV2 | — |
| Modes | — | ModesV2 = the "All modes" sheet opened from Home (Home itself keeps its layout) | — |
| Library | LibraryV1 (1.6.10, 3554m) | LibraryV2 | — |
| Settings + hardware setup | SettingsV1 (1.6.10, 3554l) | SettingsV2 | — |
| Export + render queue | ExportV1 (1.6.10, 3554m) | ExportV2 | Stems tab for Music (3554k) |
| Music Mix view | MixerV1 (1.6.10, 3554n) | MixerV2 | — |
| Plug-in manager | PluginsV1 (1.6.10, 3554n) | PluginsV2 | — |
| Notifications + Help | NotifyHelpV1 (1.6.10, 3554c/d) | NotifyHelpV2 | — |
| Phone companion | — | CompanionV2 (plan, 1.7.x) | — |
| Dialogs, prompts, toasts, splash, installer | DialogsV1 (1.6.8 brand/fidelity tasks + 3445 review) | DialogsV1 | — |
| Logo | LogoLockup + LogoOptical | — | Logo, LogoRefined (history) |
| Editor entry points (Home "What are you making?", Quick / Story / Timeline) | (not built: OWNER SIGN-OFF PENDING, task 3799a21b held) | EntryHomeV1, EntryQuickV1, EntryStoryV1, EntryTimelineV1, EntryHandoffV1 | EntryStoryTextV1 (Story > Text, only once the Speech pack exists) |

Older versions (V2..V5) are kept for history; when two boards disagree, the newest one in the table wins. "Build target now" = what the current release task matches; the newest board shows features that land with their own tasks.
Rules: build the look exactly; never fake data (a feature that is not built yet is hidden until its task lands); never remove a feature.
Feature lists per round: planning/roadmap/ADDENDUM-STUDIO-CONSISTENCY-2026-11-07.md (rounds 1-7) and ADDENDUM-COMBINED-MUSIC-VIDEO-2026-11-07.md.


## Menu row on every screen (owner 2026-11-07 20:01 PT)
The File / Edit / View / Media / Tools / Window / Help menu row STAYS on every app screen (Home and all studios), as a slim 28 px row above the top bar - see HomeMenuV1.png. Only Login / lock and first-run Onboarding have no menu row. Boards drawn without it still get it; every command in the menus is also in Ctrl K.

## Full file list
- Browser.png + Browser.dc.html
- BrowserV2.png + BrowserV2.dc.html
- BrowserV3.png + BrowserV3.dc.html
- BrowserV4.png + BrowserV4.dc.html
- BrowserV5.png + BrowserV5.dc.html
- Combined.png + Combined.dc.html
- CombinedV3.png + CombinedV3.dc.html
- CombinedV4.png + CombinedV4.dc.html
- CombinedV5.png + CombinedV5.dc.html
- DJ.png + DJ.dc.html
- DJV2.png + DJV2.dc.html
- DJV3.png + DJV3.dc.html
- DJV4.png + DJV4.dc.html
- DJV5.png + DJV5.dc.html
- DJV6.png + DJV6.dc.html
- Documents.png + Documents.dc.html
- DocumentsV2.png + DocumentsV2.dc.html
- DocumentsV3.png + DocumentsV3.dc.html
- DocumentsV4.png + DocumentsV4.dc.html
- DocumentsV5.png + DocumentsV5.dc.html
- Home.png + Home.dc.html
- HomeCompact.png + HomeCompact.dc.html
- HomeV2.png + HomeV2.dc.html
- HomeV3.png + HomeV3.dc.html
- HomeV4.png + HomeV4.dc.html
- HomeV5.png + HomeV5.dc.html
- Image.png + Image.dc.html
- ImageV2.png + ImageV2.dc.html
- ImageV3.png + ImageV3.dc.html
- ImageV4.png + ImageV4.dc.html
- ImageV5.png + ImageV5.dc.html
- ImageV6.png + ImageV6.dc.html
- Lighting.png + Lighting.dc.html
- LightingConsoleV7.png + LightingConsoleV7.dc.html
- LightingLiveV6.png + LightingLiveV6.dc.html
- LightingV2.png + LightingV2.dc.html
- LightingV3.png + LightingV3.dc.html
- LightingV4.png + LightingV4.dc.html
- LightingV5.png + LightingV5.dc.html
- LightingV6.png + LightingV6.dc.html
- Live.png + Live.dc.html
- LiveV2.png + LiveV2.dc.html
- LiveV3.png + LiveV3.dc.html
- LiveV4.png + LiveV4.dc.html
- LiveV5.png + LiveV5.dc.html
- LiveV6.png + LiveV6.dc.html
- LiveVisualsV7.png + LiveVisualsV7.dc.html
- Login.png + Login.dc.html
- Logo.png + Logo.dc.html
- LogoLockup.png + LogoLockup.dc.html
- LogoOptical.png + LogoOptical.dc.html
- LogoRefined.png + LogoRefined.dc.html
- Main.png + Main.dc.html
- MainV3.png + MainV3.dc.html
- MainV4.png + MainV4.dc.html
- MainV5.png + MainV5.dc.html
- MainV6.png + MainV6.dc.html
- MusicChannelV7.png + MusicChannelV7.dc.html
- Onboarding.png + Onboarding.dc.html
- Player.png + Player.dc.html
- PlayerV2.png + PlayerV2.dc.html
- PlayerV3.png + PlayerV3.dc.html
- PlayerV4.png + PlayerV4.dc.html
- PlayerV5.png + PlayerV5.dc.html
- Sheets.png + Sheets.dc.html
- SheetsV2.png + SheetsV2.dc.html
- SheetsV3.png + SheetsV3.dc.html
- SheetsV4.png + SheetsV4.dc.html
- SheetsV5.png + SheetsV5.dc.html
- Stage.png + Stage.dc.html
- StageShowV7.png + StageShowV7.dc.html
- StageV2.png + StageV2.dc.html
- StageV3.png + StageV3.dc.html
- StageV4.png + StageV4.dc.html
- StageV5.png + StageV5.dc.html
- VideoEditor.png + VideoEditor.dc.html
- VideoEditorV3.png + VideoEditorV3.dc.html
- VideoEditorV4.png + VideoEditorV4.dc.html
- VideoEditorV5.png + VideoEditorV5.dc.html
- MediaToolsV1.png + MediaToolsV1.dc.html
- ModesV1.png + ModesV1.dc.html
- HomeV6.png + HomeV6.dc.html
- LibraryV1.png + LibraryV1.dc.html
- SettingsV1.png + SettingsV1.dc.html
- ExportV1.png + ExportV1.dc.html
- MixerV1.png + MixerV1.dc.html
- PluginsV1.png + PluginsV1.dc.html
- NotifyHelpV1.png + NotifyHelpV1.dc.html
- CompanionV1.png + CompanionV1.dc.html
- MediaToolsV2.png + MediaToolsV2.dc.html
- ModesV2.png + ModesV2.dc.html
- HomeV7.png + HomeV7.dc.html
- LibraryV2.png + LibraryV2.dc.html
- SettingsV2.png + SettingsV2.dc.html
- ExportV2.png + ExportV2.dc.html
- MixerV2.png + MixerV2.dc.html
- PluginsV2.png + PluginsV2.dc.html
- NotifyHelpV2.png + NotifyHelpV2.dc.html
- CompanionV2.png + CompanionV2.dc.html
- HomeMenuV1.png + HomeMenuV1.dc.html
- DialogsV1.png + DialogsV1.dc.html
- TimelineElementsV1.png + TimelineElementsV1.dc.html
- TypographyV1.png + TypographyV1.dc.html
- EntryHomeV1.png + EntryHomeV1.dc.html
- EntryQuickV1.png + EntryQuickV1.dc.html
- EntryStoryV1.png + EntryStoryV1.dc.html
- EntryStoryTextV1.png + EntryStoryTextV1.dc.html
- EntryTimelineV1.png + EntryTimelineV1.dc.html
- EntryHandoffV1.png + EntryHandoffV1.dc.html

## Round 9 (2026-11-07 20:30 PT) — fonts + timeline elements
| Board | What | Task |
|---|---|---|
| TimelineElementsV1 | Shared playhead (flag head, glow, drag bubble bar|beat + time, snap line), ruler click/jump, loop range, in/out flags, marker pins, trim handles, hover scrub, overview/follow/zoom — Music, Video, Combined (later DJ/Lighting/Stage) | 3444b54 |
| TypographyV1 | Bundled fonts (Inter, Space Grotesk, Share Tech Mono, Courier Prime; SIL OFL 1.1, offline woff2), type scale, wordmark | 3444b53 |
- KeyboardV1.png + KeyboardV1.dc.html
- KeyboardV2.png + KeyboardV2.dc.html

## Round 10 (2026-11-08 02:25 PT) — on-screen MIDI keyboard
| Board | What | Task |
|---|---|---|
| KeyboardV1 | On-screen + computer-key MIDI keyboard: Music bottom tab "Keyboard" (3 octaves, octave/velocity/sustain/scale) + compact transport pop-up; plays/records the selected instrument track | 3444f9j |
| KeyboardV2 (BUILD TARGET, owner "improve it" 02:25 PT) | Keys / Pads / Chords modes, pitch + mod wheels, 88-key range bar, velocity modes, Latch, scale Off/Dim/Snap, held-notes + chord readout, MIDI-in indicator, REC badge, draggable S/M/L pop-up | 3444f9j (keys, wheels, range, pop-up) + 3444f9k (pads, chords) |

## Round 11 (2026-11-19) — editor entry points (CE-entry-points-design, OWNER SIGN-OFF PENDING)
One project, one timeline (`Project.arrangement`), three ways in. Source: `entry-points/EntryPoints.html` (states home, quick, story, storytext, timeline, handoff; shots for all 7 themes x 1366x768 + 1920x1080 in `entry-points/`, 84 PNGs). The six `Entry*V1.dc.html` boards load that source for one state (theme via `?theme=`); their PNGs are Mirage 1440x900. Report + owner questions: planning/reports/CE-entry-points-design.md. Build task: queue-hold/3799a21b-CE-entry-points-build.md (held until the owner signs off).
| Board | What | Task |
|---|---|---|
| EntryHomeV1 | Home: "What are you making?" (Video / Music / Music Video = existing create cards) + "How do you want to start?" (Quick / Story / Timeline), "Start this way next time", Recent with last-used mode badge | 3799a21b |
| EntryQuickV1 | Quick: Media / Music / Style steps (existing QuickView + montage recipe + scene templates), Build first cut, view-only timeline strip, Open in Timeline / Edit as Story | 3799a21b |
| EntryStoryV1 | Story > Cards: outline + scene cards (existing Storyboard) + preview + scene inspector; card moves are timeline ops (one undo) | 3799a21b |
| EntryStoryTextV1 | Story > Text: transcript lines, struck-through = ripple cuts; shown ONLY when a transcript exists (Speech pack) — never fake text | later (needs Speech pack) |
| EntryTimelineV1 | Timeline (existing Advanced view) + studio-bar Quick / Story / Timeline switch + View > Edit as | 3799a21b |
| EntryHandoffV1 | Back to Quick after timeline edits: Keep my edits (default) / Rebuild a new cut as Version 2 (Version 1 kept); toast after Open in Timeline | 3799a21b |
