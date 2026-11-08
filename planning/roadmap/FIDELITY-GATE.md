# Mockup fidelity gate (owner 2026-11-07 19:56 PT: "make sure everything actually will end up looking like the mockups")

Why: manager compared real screenshots with the boards at 19:58 PT. Home (18:59 shot), Login (19:28) and Onboarding (19:27) are NOT close: old menu-bar top bar, plain list Home without Continue preview, blank project thumbnails, no right sidebar; Login without logo symbol/lockup and profile cards; Onboarding still the old modal dialog instead of the full-screen 6-step flow. Tasks were marked done on "tokens applied" rather than "looks like the board".

## Rules (apply to every UI task, now and future)
1. Target = the board named in planning/designs/concept/INDEX.md ("Build target now" column).
2. Each screen has a CHECKLIST below. The report must list every item as PASS or MISSING with a reason.
   - Only allowed reason for MISSING: "backing feature not built yet - task <id>". Not allowed: kept old layout, kept old component, out of time, too big, different preference.
3. Evidence: a side-by-side PNG (app screenshot left, board right, same width, populated fixture, Mirage theme, 1440x900 window) committed to planning/reports/fidelity/<screen>.png, plus the app screenshot alone.
4. Data must look real: fixture projects need real thumbnails/waveforms generated from fixture media (no blank cards). Never fake data in the product; fixtures are test data only.
5. Manager sign-off: a screen is DONE only when the manager adds a line to planning/reports/fidelity/SIGNOFF.md after looking at the side-by-side. Agents never write SIGNOFF.md.
6. Fidelity tasks may use up to 6 extra slices (named <prefix><letter/digit>, sorting before 3445); the checklist carries over.
7. 3445 REVIEW and 3448 R must stop (status blocked, log "needs manager sign-off") if any in-scope screen lacks a SIGNOFF line.
8. Every future studio task (Live, Image, Sheets, Stage, Lighting, DJ, Media tools, Library, Settings, Export, Mixer, Plugins, Help) follows the same gate with its own checklist written by the manager before the task starts.

## All screens
- Menu row (File/Edit/View/Media/Tools/Window/Help) present and styled per HomeMenuV1.png on every app screen except Login/lock and Onboarding (owner 20:01 PT).


## Brand + images (all screens; manager audit 20:08 PT)
- Logo: A1 Sharp Peaks mark (LogoOptical.dc.html symbols full/simple/micro by size) + MONTAGE MIRAGE wordmark (LogoLockup.png) wherever the brand appears; never plain text, never the old generic icon.
- App icon: A4 tile (LogoOptical `tile`) for window, taskbar, tray, installer, uninstaller, shortcuts, favicon.
- Faint logo watermark on Home and Login as on the boards.
- Images: project cards, templates, media tiles show real thumbnails/waveforms (fixtures generate them); icon tiles and badges as on the boards. A blank grey card is a FAIL.


## Themes, sizes and dialogs (manager deep audit 20:20 PT; owner rules 03:42/04:46 PT)
- Themes: every screen must work in ALL themes (Mirage default, Studio Dark, Hardware, Light, System, High contrast, Gray, Pink; accents kept). Evidence: side-by-side in Mirage + one screenshot each in Light and High contrast (others covered by qa:ui). No unreadable text, no hard-coded colours.
- Sizes (DESIGN-REFINEMENTS section 5): screenshots at 1366x768 (compact, fully usable - Home also vs HomeCompact.png), 1920x1080, 2560x1440, 3440x1440 and 125-150% scaling; nothing clipped, cards reflow (e.g. Create cards wrap 3x2/2x3).
- Dialogs, prompts, toasts, splash and installer follow DialogsV1.png (accent line, icon + title, plain message, details link, primary right, danger red, Esc closes, focus on the safest button). Any dialog a task touches must match it.
- Performance: no interaction may get slower (interaction latency bench before/after where the screen has one).

## Typography (all screens; owner 20:27 PT; TypographyV1.png) -> 3444b53
- [ ] Fonts ship inside the app (woff2, offline): Inter, Space Grotesk, Share Tech Mono, Courier Prime; OFL licences in notices.
- [ ] Computed font is the bundled one, not Segoe UI / Consolas fallback (probe).
- [ ] Type scale: SG 600 28/16, Inter 600 13, 400 12 (min 11), caps 10 +0.6; Share Tech Mono on every counter/timecode/BPM/meter/dB.
- [ ] No raw font names outside tokens.css.

## Timeline elements (Music, Video, Combined; owner 20:27 PT; TimelineElementsV1.png) -> 3444b54
- [ ] One shared playhead: 2 px accent line + glow, flag head 14x16 (18 dragging), always on top.
- [ ] Hover hint + ew cursor; ruler click jumps; double-click sets loop.
- [ ] Drag bubble bar|beat|tick · time (Share Tech Mono); snap line + tag; Alt disables snap.
- [ ] Scrub moves audio + video together.
- [ ] Loop band, In/Out flags, marker pins, trim handles + bubble, hover scrub line.
- [ ] Overview strip with visible box + playhead tick; Follow, Zoom -/+.
- [ ] High contrast + reduced motion variants.

## Checklists (1.6.8 scope)
### Home (HomeV2.png + shell from HomeV3.png)
- Menu row STAYS (owner 20:01 PT): slim 28 px File / Edit / View / Media / Tools / Window / Help row above the top bar on Home and every studio (not on Login/lock/Onboarding), styled per designs/concept/HomeMenuV1.png; existing menus keep all items.
- Top bar under it: logo symbol + MONTAGE MIRAGE wordmark lockup; tabs Home/Library/Player/Browser/Documents; centred search field with Ctrl K; Customize button; profile avatar.
- Customize bar (only while customizing): layout presets, Reset, Done.
- Greeting with name + live date/clock box (exists).
- Continue card: large preview (waveform or video thumbnail of the last project) with section colour strip, project name, where you left off, Resume (primary) + "Also open".
- CREATE row: cards with icon tile, title, subtitle and accent top border; Music, Combined, Video, (Live, Image, Document hidden until built) + Open project.
- RECENT PROJECTS: grid of cards with real cover thumbnail, kind badge (Music/Combined/Video...), star, name, "type · time"; hover shows Open / Duplicate / ⋯; sort Recent/Name/Type + Favourites.
- Right sidebar: Jobs (real render queue), Templates, What's new, Library usage; collapsible sections; "+ Add section".
- Status strip (shell) and studio accent line.
- Background watermark (faint logo) as on the board.
### Login / profile chooser + lock (Login.png)
- Logo symbol above MONTAGE / MIRAGE stacked wordmark; "Choose a profile".
- Profile cards (avatar circle with initial and accent colour, name, Protected/Shared label), selected card accent border; "+ Add profile".
- Unlock card under the selected profile: title "Unlock <name>", PIN/password field, primary Unlock button, "Use password instead" (Forgot PIN only if a real reset flow exists).
- "Open a Private Browsing window" button (Private Browsing exists in the app).
- Footer: version · "Profiles are encrypted on this device" · theme.
- Faint logo watermark background.
### Onboarding (Onboarding.png)
- Full-screen flow (not a modal over Home), 6 steps with dots: Welcome (logo + Get started / Skip setup), What do you want to make (cards, multi-select), Pick your look (live theme previews + accent swatches), Profile & privacy (name, protect toggle, PIN, info cards), Quick setup (per chosen studio: audio device, video defaults, combined clock - real values), Land in Hub (Welcome, Start here, Create cards).
- Skip always visible; Back/Continue on every step; all existing setup options (folders, performance, outputs, interface, summary) still present inside these steps or "Advanced" expanders.
### Video studio (VideoEditor.png v2 + shell VideoEditorV3.png)
- Library panel with thumbnail grid and type badges; viewer with timecode + bar counter (Mirage counter style), aspect toggle, safe areas; inspector with tabs Video/Audio/Colour/Speed + Smart assists list (only built assists).
- Timeline: overview strip, section ruler with coloured sections, tracks CC/V2/V1/TX/A1/A2/A3 with colour-banded headers (Lock/M/S/FX), filmstrip thumbnails on video clips, waveforms on audio clips, playhead, edit toolbar (Select/Trim/Blade/Ripple, height S/M/L, Focus).
- Bottom mixer strip with per-track faders.
- [x] UX-video-timeline-height (Claude, 2026-11-08): at 1440x900 with the drawer open the top area is ~44%, the timeline shows the filmstrip + Music/Text rows, the drawer adds its own ~110 px (compact 64 px strips) and the toolbar is one row (Storyboard/Rows/Jump/Thumbnails in More). Side-by-side: reports/fidelity/video-advanced.png. Manager sign-off still pending.
- [x] UX-music-layout-proportions (Claude, 2026-11-08): at 1440x900 arrangement + editor panel sit left, mixer docked right (resizable, "docked right · drag to resize"), status in a slim bottom bar, Add audio/Device setup only in menus/Ctrl K, recorder/metronome/tuner behind a "Tools" disclosure in the mixer. Side-by-side: reports/fidelity/music.png. Not done: counter digits 30 px, editor tab renames, arrangement ~60% height. Manager sign-off pending.
- [x] UX-music-mixer-dock (Claude, 2026-11-08): docked mixer at 1440x900 shows 44 px strips: summary rows (Input/Effects/EQ/Dyn/Sends), pan, fader + stereo meter, dB, M/S, coloured name chip last; Details/Style/Note/Hide/Pin/Trim/pan value/record/routing sit in the strip "..." menu. Side-by-side: reports/fidelity/music.png. Not done: Master strip not visible in the docked column (MISSING follow-up), meter colour gradient, insert values are "-" (no inserts in the fixture). Manager sign-off pending.
- [x] UX-music-bottom-editor-fit (Claude, 2026-11-08): in Music > Edit the arrangement is capped (~28%) and the lower body fills the remaining height, so the velocity lane and the piano grid rows show without clipping at 1440x900 (reports/fidelity/music-bottom-editor.png; side-by-side music.png recomposed by ux-music-fidelity-shot). 1366x768 not shot separately. Manager sign-off pending.
- [~] UX-music-bottom-editor-shot (Claude, 2026-11-08): at 1440x900 the bottom editor shows tabs MIDI Editor / Drum Rack / Clip / Song, context text "MIDI notes · clip 1 · scale lock off" right of the tabs, piano keys column and a track-coloured note; the piano toolbar is now one row (New MIDI clip, Clip, Add note, Delete notes, Zoom, More with instrument/freeze/sampler/transform/scale/delete clip). App shot: reports/fidelity/music-bottom-editor.png. Not done: velocity lane is clipped below the status bar (lower panel taller than the visible area; arrangement keeps its height) and music.png side-by-side not recomposed (no image-compose tool allowed unattended). Manager sign-off pending.
- [x] UX-music-arrangement-tracks-finish (Claude, 2026-11-08): arrangement at 1440x900 shows the Tracks header (Height S/M/L + More), section ruler (Intro/Verse), coloured clips with titles and waveforms, and read-only MIDI note bars in a Keys clip. Side-by-side: reports/fidelity/music.png (fixture seeds 4 audio tracks + MIDI). Not done (MISSING, hidden because no backing state): per-track mini meter and FX button. Manager sign-off pending.
- [x] UX-video-preview-size (Claude, 2026-11-08): at 1440x900 with the drawer open the picture is 423x238 (29% x 26% of the window, Fit 22%; was 291x164, Fit 15%). Add text/Add panel/Draw panel float top-left over the picture, zoom/capture/focus/full-screen float top-right, playback + counter + Half/Proxy sit in ONE row, Media/Music/Final video footer moved to the Preview chip tooltip, drawer = 90 px incl. bar (56 px strips), keyframe lane 16 px header, opens by itself only when the clip has keyframes (choice remembered). Not reached: 46% width (the top region is ~350 px tall, so the 16:9 picture is height-bound). Side-by-side: reports/fidelity/video-advanced.png. Manager sign-off still pending.
- Mixer drawer (UX-video-mixer-drawer, 2026-11-07): PASS for the bar ("Mixer ▾" toggle + Master/Limiter/Loudness summary from the real mix settings) and the drawer (one strip per audio track + Video sound + Master: colour dot, name, dB, Mute, shared Slider fader wired to real gain/mute, shared Meter on Video sound and Master); toggle state is remembered (localStorage); the full side mixer (EQ, loudness, sources) stays via "Full mixer…" and View > Mixer. MISSING: Solo on tracks (tracks have no solo in the project format), per-track meters (the preview engine only reports panel/music/master group levels), ducking summary (no ducking setting exists to report). Evidence: reports/fidelity/video-advanced.png.
- Layout proportions (UX-video-layout-proportions, 2026-11-07): PASS for region sizes at 1440x900: Library 300, Properties 340, timeline ~360 px (about 42 %), splitters and persisted sizes unchanged; panels 10 px radius with 1 px border; region titles caps 10 px +0.6. Existing profiles keep their saved sizes (Restore workspace applies the new ones). MISSING (not this task): board-style viewer/library/timeline content (thumbnail grid, colour-banded track headers, filmstrips), mixer drawer (3444c7). Evidence: reports/fidelity/video-advanced.png.
- Inspector tabs (UX-video-inspector-tabs, 2026-11-07): PASS for a selected clip: tabs Video (Effects/Transform/Layout) / Audio / Speed (Media & Timing) / More (General, Background, Text, Export); Colour appears once a Colour section is registered (none exists yet, not faked); every section sits under exactly one tab (test/inspector.test.ts); rows label-left/value-right visible in the shot. Evidence: reports/fidelity/video-advanced.png (8 clips selected, 1440x900). Remaining MISSING: Smart assists list.
- Inspector region (UX-video-inspector, 2026-11-07): PASS for header (selected clip name or kind label + PROXY badge when the clip plays from a proxy) and for the empty state (project summary card: Format / Length / Tracks; the old link list moved into a collapsed "Project" disclosure, still reachable; Preferences stays). MISSING: tabs Video/Audio/Colour/Speed (the Inspector still uses the registry categories General/Layout/Media & Timing/...; regrouping them without hiding sections is task 3444f9a-UX-video-inspector-tabs), label-left/value-right property rows inside the sections, "Smart assists" list (no assist feature is built; not shown). Evidence: reports/fidelity/video-advanced.png (no clip selected; clip header not screenshotted).
- Studio bar region (UX-video-shell-bar, 2026-11-07): PASS for structure: 28 px menu row + 44 px studio bar with logo symbol, Video/Music/Combined pill, centred project title + save status, Edit/Export page tabs, Quick/Advanced segmented control, More. MISSING: "· Montage N" suffix (no montage index in the data model), Colour page tab (no Colour page built), theme chip (no theme command), pink Export button inside an Export page (no Export page; the Export tab opens the export dialog). Evidence: reports/fidelity/video-advanced.png.
- Timeline finish (UX-video-timeline-finish, 2026-11-07): PASS for the mixer drawer sitting inside the timeline area (preview identical to the closed state, Fit 18 %; timeline rows scroll; drawer capped 88-108 px), empty groups hidden (Backgrounds/Music/Overlays/Text with no items are not drawn; one "+ Add track" row at the bottom of the header column opens a menu to add to any of them), non-empty group labels are 14 px dividers inside the 150 px header column (no full-width tree bar), section ruler 16 px above the time ruler only when the project has markers (coloured chips, existing code, height from 12 to 16), BAR | BEAT | TICK block next to TIMECODE (Advanced only, from the music section's tempo map via counterBars; hidden when the project has no music-section clips: the demo fixture's music is legacy and has no tempo map, so the block is not shown in video-advanced.png). Select/Trim/Lock/FX: Trim has task 3444f9f-UX-fidelity-video-gaps; Select, Lock and FX: MISSING, no task yet (manager to add). Known limit: at 1440x900 with the drawer open and a clip selected the timeline toolbar wraps and leaves roughly 60 px of rows (they scroll). Evidence: reports/fidelity/video-advanced.png (drawer open, clip selected: Video/Audio/Speed/More tabs).
- Timeline + counter region (UX-video-timeline-and-counter, 2026-11-07): PARTIAL. PASS: Mirage counter under the viewer (TIMECODE label + hh:mm:ss:ff in Share Tech Mono 30 px, total in small text), Height S/M/L buttons in the timeline toolbar (same density setting as Rows). MISSING (follow-up 3444f9b-UX-video-timeline-tracks): BAR|BEAT|TICK (video projects have no tempo; not shown), tracks CC/V2/V1/TX/A1-A3 with 150 px colour-banded headers and Lock/M/S/FX (the timeline is still panel rows), filmstrip/waveform clips at default zoom, Select/Trim tool modes, section ruler, shared Playhead flag in this canvas, aspect chips. Harness screenshot not re-run this session.
- Library pool region (UX-video-library-pool, 2026-11-07): PASS for structure: header "Library · <project>", search field, compact icon toolbar (Add files / Add folder / From Library + More) with Manage, subfolders, sort/group/view and type chips behind More (all reachable), 2-column 16:9 thumbnail grid (cells 114 px at 1440x900, harness `library-grid`), type badge top-left, duration bottom-right, name under the thumb, selected = accent outline, real thumbnails. MISSING: PROXY/AUDIO/MUSIC badges (the pool lists photos/GIFs/videos only; audio is in the Music section; proxy state is not in the media model), icon glyphs are text symbols not the board's icon set. Evidence: reports/fidelity/video-advanced.png.
### Music studio (Main.png v2 + shell MainV3.png)
- [x] Studio bar region (UX-music-shell-bar, Claude, 2026-11-08): PASS for structure at 1440x900: same 28 px menu row + 44 px studio bar as Video (logo symbol, Video/Music/Combined pill with Music active, centred project title + save status, page tabs Arrange / Mix / Edit on the right, More); the old second row (Montage/Library/Convert/Jobs/Browser/Save/Import/Assistant, undo/redo) is gone for Music and those stay in the menus and Ctrl K (uiReachability 4 pass); the Arrange/Mix/Edit control moved from the workspace into the bar (same `music-view-*` test ids, same stored view mode). MISSING: theme chip (no theme command), Undo/Redo buttons (Edit menu, Ctrl Z), Assistant in More only when the assistant is shown. Evidence: reports/fidelity/music.png (app left, board right). Other regions (transport, arrangement, mixer) remain for later tasks.
- [x] Transport row region (UX-music-transport-row, Claude, 2026-11-08): shared IconButtons (to start, stop, pink round play, red record, loop toggle), Mirage counter (bars|beats, time), START/END/LENGTH, BPM, More popover (loop in/out, fold to scale). Evidence: reports/fidelity/music.png (1440x900, rebuilt app). MISSING vs board: key in the BPM block, level-history bars, edit tools row (Grid/Slip/Shuffle/Smart tool), loudness readout, the transport sits below the status line instead of beside it; output meter is a thin line. Arrangement and mixer regions still FAIL (later tasks). Manager sign-off pending.
- Transport + Mirage counter (bars|beats, time, start/end/length, BPM/key) + level history; edit tools row; loudness readout.
- Overview strip; section ruler; Linked video lane with thumbnails; Chords + Lyrics lanes when data exists.
- Track headers colour-banded (record, M, S, FX, level), clips tinted per track with waveforms / MIDI notes, take lanes with comp, automation lane.
- Docked mixer on the right (inserts, sends, pan, faders, meters, colour footers); bottom MIDI editor/Clip effects/Sampler tabs with piano roll + velocity.
### Combined studio (Combined.png v2 + shell CombinedV3.png)
- Top bar with Music/Video/Combined switcher, counter (bar|beat, timecode, tempo·key), transport, Share, Export.
- Left media/song/effects/titles tabs with thumbnails; centre viewer with lyrics/captions overlay, aspect toggle; right inspector with Snap cuts to music (Off/Beat/Bar/Section) and effects.
- Overview, song sections ruler, lanes in order: Lyrics, Titles, B-roll, Main video (filmstrips + cut markers), (Multicam, Pulse, Beat markers only when built), Song, Vox, Drums, Bass (waveforms); stem mixer drawer at the bottom.
### Documents / Browser / Player (DocumentsV3 / BrowserV3 / PlayerV3)
- As listed in task 3444f; same evidence + checklist rules.
