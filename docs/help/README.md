# User help

Getting around: [Switch studios and pages](settings/switch-studios-and-pages.md) (the one pill at the left of the bar).

Music Studio views: [Arrange, Mix and Edit, velocity lane, automation lane and mixer rows](music/view-modes.md). Automation: [modes, recording moves and plugin lanes](music/automation.md). Memory locations: [add, rename and recall](music/memory-locations.md). Clips: [time stretch and pitch shift](music/time-stretch.md). Effects: [built-in effect editors, EQ curve, presets and A/B](music/effects.md), [mid/side and strip thumbnails](music/strip-mid-side.md), [de-esser, saturation and strip presets](music/strip-de-esser.md), [multiband compressor](music/strip-multiband.md), [VCA groups, Spill and macros](music/mixer-vca.md), [loudness card and saved mixer views](music/mixer-views.md), [mix snapshots, mix A/B and mix templates](music/mixer-snapshots.md), [reference match](music/reference-match.md), [modulation: LFOs, envelopes, step sequences and MIDI sources](music/modulation.md). Plugins: [multi-output instruments](music/multi-output-instruments.md) (each output on its own mixer channel). Export: [stems by role: dialogue, music and effects](music/dme-stems.md), [CD master image](music/cd-master.md), [burn an audio CD](music/burn-audio-cd.md).

Development MIDI composition: [Piano roll](music/piano-roll.md), [Drum rack](music/drum-rack.md) and [first MIDI phrase](tutorials/first-midi-phrase.md). MIDI tracks play and export through the built-in instrument ([Hear and export MIDI](music/instruments.md)) or through your own samples ([Sampler](music/sampler.md)); MIDI recording remains unavailable.

MIDI files: [Import and export MIDI files](music/midi-files.md) (Standard MIDI files in and out; protected projects refuse export).

Development on-screen keyboard: [On-screen keyboard](music/on-screen-keyboard.md) plays and records notes on an armed MIDI track.

Performance and dropouts: [Performance panel](music/performance.md) (CPU per track, bus, master and plugin, load per core, dropout log with the likely cause and what to try).

Monitoring: [Monitoring, headphone mixes and talkback](music/monitoring.md) (speaker dim/mono/mute, feedback guard, up to four cue mixes with a hearing limiter, talkback).

Timecode sync: [Timecode sync and machine link](music/timecode-sync.md) (follow LTC or MTC from another machine, send LTC, Test loopback, two-computer setup, calibration, word clock).
Picture output: [Picture output](music/picture-output.md) (full-screen picture on a chosen display, locked to the music transport clock; follows LTC/MTC chase when locked).

Development controller data: [Controller lane and event list](music/controllers.md), including bounded SysEx7 payload editing. No native output, recording, MIDI2 or MPE is claimed.

Video projects: [Mixer](video/mixer.md) covers listening volume, panel and track levels, mute/solo, EQ and loudness in Video and Music Video. [Version history](video/version-history.md) names a version of the project or restores an earlier one (the current work is kept first). [Restore from backup](video/restore-from-backup.md) recovers an earlier automatic backup as a new copy. [Alternates on a clip](video/clip-alternates.md) stacks other shots or takes on one clip and cycles them with Alt+] / Alt+[. [Lane lock and sync lock](video/lane-lock-sync-lock.md) locks a lane against edits or keeps sync-locked lanes shifting together on insert and extract. [Keyframe lane](video/keyframe-lane.md) edits keyframes under the timeline and copies them between clips and music with Ctrl+C / Ctrl+V. [Edit audio in Music Studio](video/edit-audio-in-music-studio.md) sends a soundtrack piece to Music Studio and brings the result back. [Media tools](video/media-tools.md) is the shared Convert + Split / Trim window (Files | Cut | Output | Queue). [Timeline for other editors](video/timeline-for-other-editors.md) saves the timeline as OTIO, FCP 7 XML or EDL, or sends it to DaVinci Resolve / Premiere Pro (protected projects refuse). [JPEG 2000 masters](video/jpeg2000-masters.md) exports an archive master (image sequence or MXF, Advanced export view, development builds) and imports .jp2/.j2k/.j2c stills and MXF.

Music Video tools (1.6.15 structure): [Music Video tools index](music-video/README.md) maps beat/tempo analysis, cut to beat, anchors, music-driven visuals, lyrics, transpose, loop browser and stem exchange. Feature pages are honest stubs until each tool ships. Offline catalog: [OFFLINE-INDEX.md](OFFLINE-INDEX.md).

Settings: [Accessibility](settings/accessibility.md) covers reduce motion, UI scale, colour-blind-safe tracks and keyboard use. [Appearance](settings/appearance.md) covers themes, accent, accessibility options and Command Search. [Keyboard shortcuts](settings/keyboard-shortcuts.md) covers presets, the shortcut editor, conflict checks and import/export. [In-app Help](settings/in-app-help.md) covers the Help panel (F1 / ? Help), what's this, first-use tips and HELP results in Ctrl K. [Notification centre](settings/notification-centre.md) covers the top-bar bell, filters, toast linking and Do not disturb. [Maintenance centre](settings/maintenance-centre.md) covers Settings → Maintenance (health + confirm-gated cleanup). [First start, intro and installer](settings/first-run-and-installer.md) covers Setup, Replay intro and start routing.

What's new: [What's new and Help replay](whats-new.md) covers dismissible Help > What's new…, the generated demo copy (Keys and Bass), and Help > Replay intro.

Diagnostics: [Report a problem](report-a-problem.md) builds a local, reviewable zip; nothing is uploaded. [Send feedback](send-feedback.md) adds your note and an optional screenshot (off by default).

Help describes actual tested behavior. A new/changed user-visible feature is not done until its current help page ships, with real app-harness screenshots where relevant. A pure model or unavailable control gets a clear limit, never fictional usage instructions. Every newly possible creator journey stage also needs a tutorial using the journey fixtures.

Studio folders: music, video, capture, documents, live, image and library; tutorials joins studios. Current first pages cover [Music basics](music/basics.md), [recording and recovery](music/recording.md), [Mix as audio file (WAV/AIFF/FLAC/MP3/stems)](music/export-wav.md), [loudness targets (sources; presets not in UI yet)](music/loudness-targets.md), [meters and scopes](music/meters.md), [audio/MIDI device setup](music/devices.md), [processing threads (multicore mixing)](music/processing-threads.md), [plug-ins / VST3 (not hosted yet)](music/plugins.md) and [a first audio song](tutorials/first-audio-song.md).

Follow STYLE.md. COVERAGE.md conservatively indexes checklist and feature-matrix candidates by source line and page presence; it is not proof that all features have complete help. Missing pages and partial coverage are explicit debt. QA checks current text, working links, shortcut names and release-matching harness images. No competitor manuals/UI/assets are copied.

In-app Help (F1 / ? Help panel, what's this, first-use tips, Ctrl K HELP group) ships with UQ-5 / HD-3; search works offline. Guides → Offline reference and Ctrl K open the bundled Markdown pages from this folder (regenerate with `npm run help:offline:gen`). [OFFLINE-INDEX.md](OFFLINE-INDEX.md) is the human catalog. Protected-profile help needs no network. No external upload or account is needed to read these files.
