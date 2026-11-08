# ADDENDUM - Suite-wide studio consistency + per-studio upgrades (owner-approved 2026-11-07 18:13 PT: "add it")

Visual targets: planning/designs/concept/*.png (all studio boards were updated to show these).

## Cross-studio (SU)
- SU-1 One top bar in every studio: logo, studio picker pill in the studio's accent colour (with the family switcher where studios are related: Music/Video/Combined, Stage/Lighting/Music, Music/DJ/Live), project name + save state centred, Search everything (Ctrl K), then that studio's actions with one primary (gradient) action on the right. -> 1.6.8 (3444a2)
- SU-2 Status strip at the bottom of every studio: save/autosave, a studio-specific line, CPU + disk, Ctrl K / ? shortcuts. -> 1.6.8 (3444a2)
- SU-3 One shared right-hand Inspector shell (selection-driven: clip, cell, fixture, cue, track) built on the component library. -> 1.6.8 shell (3444a2), per-studio content as each studio lands.
- SU-4 Cross-studio drag and Send-to via Ctrl K (Sheets row -> Documents, Player clip -> Video timeline, Browser capture -> Library). -> 1.6.12 (Send-to foundation)

## Per studio
- Documents: Suggesting / track-changes mode; lyric sheet that follows playback from Music. -> 1.6.12
- Browser: right-click "Send to project" capturing audio/image/link with source + licence kept. -> 1.6.12
- Player: Compare A/B (two versions in sync) + timestamped review comments and Share review link. -> 1.6.12
- Live: replay lane; Safe scene that cuts in when a source drops. -> Live Studio plan (1.7.0)
- Image: cover/thumbnail mode with platform crop guides (1:1, 16:9, 9:16, Spotify canvas). -> Image Studio plan (1.6.14)
- Sheets: Budget-left / Days-to-shoot stat tiles and budget-vs-actual bar. -> 1.8.25
- Stage: Rehearsal mode (hide a role's lines for line-learning), cast + props tracker. -> 1.8.26
- Lighting: cue timeline aligned to the Stage script; fader caps never overflow the track. -> 1.8.27
- DJ: key-match wheel + "suggested next" (key and energy), export recorded set to video with visuals. -> 1.8.28

Rule as always: never fake data; hide what is not built; never remove a feature.


## Round 2 (owner-approved 2026-11-07 18:25 PT: "yes")
Layout rule: v2 floating cards become docked panels/tabs in the real UI (Player comments in right panel, Stage cast/props as a tab beside the cue list, Image guide labels never overlap). Boards: planning/designs/concept/*V3.png.
- Music: Arrangement view (song as draggable section blocks) + mix snapshots A/B. -> 1.6.12
- Video: Story view (one card per section, synced to music sections) + platform-safe check (captions/titles cut at 9:16 / 1:1). -> 1.6.12
- Combined: beat-pulse preview strip (cuts vs beats before playback) + hover-preview of a suggested cut. -> 1.6.12
- Home: "Today" card with the next step for each open project (from real project state only). -> 1.6.10
- Documents: call sheet / lyric sheet / shot list templates auto-filled from the project. -> 1.6.12
- Browser: licence-check badge (green/amber/red) on pages with media before download. -> 1.6.12
- Player: loudness/platform readout ("2 dB too loud for Spotify"). -> 1.6.12
- Live: chat highlight to program in one click + second-monitor full-screen multiview. -> Live Studio plan (1.7.0)
- Image: "make all sizes" export from the crop guides. -> Image Studio plan (1.6.14)
- Sheets: cells linked to project data (e.g. shots left to film). -> 1.8.25
- Stage: stage-manager prompter view (big type, current line, next cue, countdown). -> 1.8.26
- Lighting: palette strip of saved looks with colour preview on the stage plot. -> 1.8.27
- DJ: practice mode marking clean / off-beat transitions on the waveform. -> 1.8.28


## Round 3 (owner-approved 2026-11-07 18:26 PT: "yes")
- Music: loudness-matched reference track A/B; per-track groove / humanize. -> 1.6.12
- Video: multicam angle grid (switch live with 1-4); match colour between two shots. -> 1.6.12
- Combined: lyric-video templates built from word timing. -> 1.6.12
- Home: storage card (proxies, cache, old renders) with one-click clean-up (shows real sizes, confirms before deleting). -> 1.6.10
- Documents: band lyric sheet with chords to PDF; script breakdown sending props/locations to Sheets. -> 1.6.12 (PDF) / 1.8.25 (Sheets link)
- Browser: reader mode; region capture straight to Image. -> 1.6.12
- Player: cut a social clip from a chapter or A-B range. -> 1.6.12
- Live: scheduled "starting soon" countdown scene that goes live at a set time (1.7.0); remote-guest link (later; own plan, network/security review first).
- Image: brand-kit text styles (1.6.14); on-device background removal ONLY with a licence-compatible model (no GPL in product; else DEFERRED-FEATURES).
- Sheets: tax/currency columns; charts embedded live in Documents. -> 1.8.25
- Stage: blocking diagram (actor positions per scene). -> 1.8.26
- Lighting: audio-reactive looks following tempo from Music/DJ. -> 1.8.27
- DJ: per-deck stems (mute vocals/drums) and send the set straight to Live. -> 1.8.28 (stem separation needs a licence-compatible model)


## Round 4 (owner-approved 2026-11-07 18:29 PT: "yes")
- Music: chord track suggesting next chord in key; bounce in place; track freeze; vocal tuning lane; tempo map as a curve. -> 1.6.12 (tuning lane: own task, licence-clean pitch algorithm)
- Video: text-based editing (delete words in transcript = cut); auto-reframe preview of all formats side by side; adjustment layers; speed-ramp curves. -> 1.6.12
- Combined: "edit to the drop" (biggest visual moment on peak energy); chorus-repeat shot reuse; per-section looks. -> 1.6.12
- Home: weekly summary; resume at the exact frame/bar; project health badges (missing media, unsaved stems); pinned favourite tools. -> 1.6.10
- Documents: live word count + reading time; teleprompter export to Live; version history with side-by-side diff; @mention to assign. -> 1.6.12 (teleprompter -> Live plan)
- Browser: per-site permissions panel; research boards; download queue with speed limits; ad/tracker blocking (already counted). -> 1.6.12
- Player: watch-folder playlists; frame-accurate stepping with magnifier; subtitle styling; 4-up version grid. -> 1.6.12
- Live: beat-synced scene transitions; health alerts with auto bitrate fallback; multitrack ISO recording; post-stream highlights reel from markers. -> 1.7.0 plan
- Image: layer masks with brush; non-destructive filters; batch-apply a look; thumbnail from a video frame + text template. -> 1.6.14 plan
- Sheets: templates (budget, schedule, crew); conditional colours; Google Sheets/CSV import-export; formula autocomplete + help. -> 1.8.25
- Stage: auto show report; understudy swap; sound cue player with fades; per-act run timer. -> 1.8.26
- Lighting: fixture library + patch; effects engine (chase/sweep/pulse) drawn as shapes; offline preview; cue fade curves. -> 1.8.27
- DJ: smart playlists (key/BPM/energy); beatgrid editor; recording with auto tracklist; sampler pads with own one-shots; booth monitor output. -> 1.8.28


## Round 5 - visual pass (owner-approved 2026-11-07 18:33 PT: "yes"); boards designs/concept/*V5.png
- Music: instrument icons on track headers; clips in track colour with darker waveform; playhead glow.
- Video: look-colour stripe under each clip; larger filmstrip thumbnails when zoomed; scopes overlay in viewer corner.
- Combined: song sections tint the timeline background; beat lines pulse during playback.
- Home: project cards use a real frame from the project; time-of-day backdrop (dawn/day/dusk).
- Documents: paper page option; chord symbols in studio colour; margin comment bubbles.
- Browser: Private Browsing tabs get a purple edge; media cards show waveform on hover.
- Player: ambient bias-light glow sampled from the video; chapter colours in the playlist.
- Live: red ON AIR edge on the program monitor; animated meters with peak hold.
- Image: dark/light checkerboard toggle; rulers + grid in studio colour.
- Sheets: zebra rows; frozen header with shadow; status pills.
- Stage: prompt-book view (margin rule, cue numbers in the margin, printed-script look).
- Lighting: haze in the stage view; fixture icons by type.
- DJ: platters show album art and spin; frequency-coloured waveforms.
All token-driven, reduced-motion / reduced-transparency respected. Existing studios -> 1.6.9 task 3465b; future studios -> their plans.


## Round 6 - layout from owner's reference screenshots (2026-11-07 18:43 PT: "consider this ... still keep same design")
References: a lighting show timeline, a truss/stage lighting app, a scene-pad lighting app, a DMX channel/programs app, DJ apps (two decks + stems + library), and an online mastering assistant. Keep Mirage design; take layout/feature ideas only, no copied branding or assets.
Lighting (boards LightingV6.png design view, LightingLiveV6.png live view) -> 1.8.27:
- Views as tabs: Design | Live | Timeline | Patch | Programs | Input.
- Design: library tree (groups -> colours with shortcut keys, colour effects, positions, gobos, chases with rate), stage plot with truss arcs and labelled fixtures (2D/3D), programmer (dimmer, colour wheel, RGBWA+UV, shutter open/closed/strobe/pulse, movement tracking/vector, pan/tilt pad), programs list (save/reset/new/copy/delete), automation oscillation (chase/shape/phase/amount, bar sync), shortcuts preview.
- Live: show timeline synced to the song (effect lanes per group, section ruler, waveform, "auto-generate from song"), scene pad grid in banks (MIDI playable), masters (master/speed/audio/fade), tap tempo, MIDI learn, blackout, raw DMX channel view per fixture.
DJ (board DJV6.png) -> 1.8.28:
- FX bar (3 beat-synced units), master BPM/sync/REC; two frequency-coloured overview waveforms with cue markers and beat grid.
- Deck: art, title, key badge, BPM, elapsed/remaining, mini overview; jog with time ring; pad modes (hot cues / loop roll / stems / sampler / slicer) with named coloured cues (Start, Intro, Build, Drop, Break, Riff, Vocal, Outro); stems (vocal/melody/bass/drums); loop sizes 1/8-32; cue/play/sync/key lock/beat jump; pitch fader.
- Mixer: per-channel EQ + filter, meters, faders, crossfader.
- Library: tree (collection, playlists, smart crates, recordings, history, linked services), table with art, preview waveform, BPM, colour-coded key, time, energy, rating; Prepare queue; "next fits" suggestion.
Music (board MainV6.png) -> 1.6.12 (with Mastering): Master assistant: Original/Master A/B toggle with volume match, Style vs Reference track, styles Warm/Balanced/Open, loudness Low/Medium/High, LUFS/true-peak readout, Create master. All processing on-device.

Image (board ImageV6.png; owner 2026-11-07 18:57 PT, references: a pro photo editor and a vector/photo design app) -> Image Studio plan (1.6.14):
- Menu row (File, Edit, Image, Layer, Type, Select, Filter, View, Window, Help) + modes Photo | Design | Pixel | Export + saveable workspace presets (show/hide/reset panels).
- Context toolbar for the active tool (brush: size, mode, opacity, flow, smoothing, angle, pressure, symmetry; node tool: convert/action/snap).
- Tool rail (move, marquee, lasso, magic select, crop, frame, eyedropper, heal, brush, clone, smudge, eraser, fill, dodge/burn, pen, type, path select, shapes, hand, zoom) + foreground/background swatches, swap, quick mask.
- Document tabs (name, zoom, colour mode, unsaved dot), rulers, guides, status bar (zoom, px size, ppi, hint).
- Icon dock (history, comments, brushes, character, assets, snapshots) + tabbed panel groups: Colour/Swatches/Gradients/Patterns; Layers/Effects/Styles/Adjustments (kind filter, blend mode, opacity, lock, fill, thumbnails, mask/fx badges, link/fx/mask/adjust/group/new/delete); Transform/History/Navigator (X/Y/W/H/R/S).
- Select subject + refine edge (only with a licence-compatible on-device model; else manual tools only and DEFERRED-FEATURES).


## Round 7 - more owner reference screenshots (2026-11-07 19:08 PT): VJ clip-launcher app, pro lighting console, theatre show-control app, touch mixing console. Mirage design kept.
- Live -> new "Visuals (VJ)" tab (board LiveVisualsV7.png; Live Studio plan 1.7.0): layers x columns clip grid (columns can be song sections), per-layer bypass/solo/A-B/video-audio, decks, crossfader; BPM bar (+/-, nudge, /2, x2, TAP, RESYNC, PAUSE, metronome) synced to Music/DJ; output + preview monitors; composition/layer panel (dashboard macro knobs, master/speed, audio + video effect stacks with bypass/param/remove); clip panel (transport with beat-snap, waveform, speed/duration in bars, cue points, transform, blend); browser (files/compositions/effects/sources, video/audio); lyrics from Music as a source; record output.
- Lighting -> new "Console" tab (board LightingConsoleV7.png; plan 1.8.27): fixture sheet with live values (FID, dim, RGB, gobo) + Auto/Absolute/Relative/Fade/Delay/Speed/Phase; playback faders with Go+; 3D/plot/select-grid view; groups / position / colour preset pools; command line (Fixture 101 thru 108 At 80 ...); feature tabs (dimmer, position, gobo, colour, beam, focus, control, shapers, phaser); encoder bar; grand master; side view switcher.
- Stage -> "Show control" tab (board StageShowV7.png; plan 1.8.26): big GO with next-cue name + notes masthead; act run timer; cue-type toolbar (group, audio, mic, video, camera, text, light, fade, network, MIDI, timecode, start/stop/pause/load/reset/goto/arm/wait/memo/script); cue list (number, type, name, target, pre-wait, duration, post-wait/continue, status: done/next/armed/broken); inspector tabs (basics, triggers, time & loops, audio levels with output patch + per-output faders + crosspoints, audio trim, audio effects, geometry); cue lists & carts sidebar with active cues + panic; Edit/Show footer with warnings.
- Music -> "Channel" view (board MusicChannelV7.png; 1.6.12 with channel strip work): channel selector strip; input (A/B source, trim, delay, phase, on, meters); plug-in rack (VST3/CLAP, latency); dynamics (gate/comp/limit with transfer graph, threshold/ratio/knee/attack/release/makeup, side-chain, GR); 4-band EQ graph + per-band freq/gain/Q/type + HP/LP + match to reference; aux sends (Fx/monitor banks, on/pre/level); output (groups/VCA, pan, mute, fader, meter, L/R, rec); snapshot A/B, talkback, tap tempo.
