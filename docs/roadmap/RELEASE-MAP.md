# Release map (authoritative, updated 2026-11-06 04:20 PT; 1.8.x renumbered with Linked variations, Audio post-production and Localization added)
Owner 2026-11-06 03:35: breadth first (every studio gets a solid core early), then depth; every studio >= 9 at 1.0 (G9 gap-closers). See OWNER-BREADTH-FIRST-2026-11-06.txt. Releases target about 6-8 feature tasks; planners split by user-visible slice and update this file. Version numbers in older addenda/notes are superseded: resolve by MILESTONE NAME. Published versions never change.

| Version | Milestone | Queue |
|---|---|---|
| 1.6.0-1.6.6 | Foundations ... recording/encrypted takes | published (1.6.6 on 2026-11-06) |
| 1.6.7 | MIDI recording + piano roll + built-in synth; crash diagnostics; versioned files + backups; dependency hygiene + budgets | 3410-3428 |
| 1.6.8 | Quantize/groove, chord pads, sampler, drum rack, sample browser, mixer strip basics, clip gain, pan law, tuner/metronome | 3430-3448 |
| 1.6.9 | Patterns/arrangement, MIDI files, freeze/bounce, song format + stems, i18n foundation, 3-platform CI, Send feedback, demo | 3450-3499 |
| 1.6.10 | Plugins: VST3 scan/hosting/state/editors, strip inserts/sends, Linux + macOS beta downloads | 3520-3559 |
| 1.6.11 | Plugins pro: PDC, automation, MIDI learn, MPE, time-stretch/pitch, comping, monitoring/cue mixes, Ableton Link, MIDI clock | 3560-3599 |
| 1.6.12 | Mastering + music+video (Combined), key/tempo detection, onboarding, channel strip, snapshots, loudness targets, DME stems, loops, stem exchange, reference matching, Send-to foundation, transpose | PLAN 3600 |
| (prototype) | GPU compositor feasibility (disabled; go/no-go before 1.6.16) | PLAN 3699y0 |
| (evaluation) | Shared text layout (TextSpec, golden tests; G-TEXT before 1.6.15) | PLAN 3899y0 |
| (prototype) | Capture & crash-safe recording (paths A/B/C, torture lab; G-CAPTURE before 1.6.17) | PLAN 4099y0 |
| (evaluation) | Document editing model + pagination/PDF (G-DOCS before 1.6.18) | PLAN 4199y0 |
| 1.6.13 | AI foundation (providers, model manager, upscaling, analysis cache, scene detection, local runtimes, smart search, search everything, performance modes, audio-to-MIDI, drum replacement, dictation, read-aloud, AI helpers, table read, grammar, translation) | PLAN 3700 |
| 1.6.14 | Shared colour model (+ lens correction, LUT export, RAW/HEIC) | PLAN 3800 |
| 1.6.15 | Shared effects and motion library (+ graph editor, brand kit, particles/3D titles, preset browser, auto-zoom) | PLAN 3900 |
| 1.6.16 | Shared layers, masks, compositing (+ adjustment layers, split-screen/PiP templates) | PLAN 4000 |
| 1.6.17 | Capture engine core (+ separate audio tracks, markers/save-last, profiles, quick trim, Mac/Linux parity, 4K60 budget) | PLAN 4100 |
| 1.6.18 | Documents core (+ script mode, timecode links, lyrics, speaking time, outline, versions, backlinks, tasks, chord track, PDF annotate/sign) | PLAN 4200 |
| 1.7.0 | Live Studio core (+ browser sources, per-source filters, virtual camera, privacy curtain, templates, blur, auto-framing) | PLAN 4300 |
| 1.7.1 | Live broadcasting (+ OBS import, setup wizard, adaptive bitrate, health, chat/alerts, markers, scheduled) | PLAN 4400 |
| 1.7.2 | Image Studio core (+ quick edit, culling/ratings, sync edits, metadata privacy, keymaps, large-image budget) | PLAN 4500 |
| 1.7.3 | Image for creators (retouch, masks, brushes, merges, thumbnail maker, social templates, filter set) | PLAN 4600 |
| 1.7.4 | Stabilization (no new features) | PLAN 4700 |
| 1.8.0 | Advanced timeline part 1 (+ speed ramps, shortcut editor, freeze/reverse) | PLAN 4800 |
| 1.8.1 | Advanced timeline part 2 + multicam | PLAN 4840 |
| 1.8.2 | Pro ingest, interchange and offline-to-online conforming (OTIO, FCPXML, EDL, AAF where licensed; verified offload; timecode/waveform sync; recorder matching; proxies; conform) | PLAN 4880 |
| 1.8.3 | Captions, text-based editing, podcast mode, take stacks (+ translation, script-to-rough-cut, burned-in subtitles, storyboard, script-to-caption, brainstorm) | PLAN 4920 |
| 1.8.4 | Linked variations (master + YouTube/vertical/lyric/teaser/clean versions with inheritance and overrides) | PLAN 4960 |
| 1.8.5 | Audio + Auto Montage (+ AI mix tools, audio quantize, creative audio effects, licence-gated AI music) | PLAN 5000 |
| 1.8.6 | Live Studio pro (+ live captions, auto switching, graphics panel, soundboard, Stream Deck, guests, instant replay) | PLAN 5040 |
| 1.8.7 | Music expansion (effects pack, clip launcher, synths, racks, MIDI FX, harmonizer, scoring to picture, tempo ramps, DAW import) | PLAN 5080 |
| 1.8.8 | Immersive audio (object authoring, 3D panner, binaural monitoring, ADM BWF, calibration; Dolby only if licensed) | PLAN 5120 |
| 1.8.9 | Audio post-production (ADR, Foley, SFX spotting, dialogue conforming, cue sheets, DME delivery) | PLAN 5160 |
| 1.8.10 | Advanced AI (+ continuity assistant, morph cut, dubbing, routing, project actions, songwriting helpers, practice mode, quick actions) | PLAN 5200 |
| 1.8.11 | Localization (language versions: titles, graphics, captions, dubbing, mixes, change tracking) | PLAN 5240 |
| 1.8.12 | Image design (typography, paths, styles, mockups, print, collage, vector, pixel art, animated, 16/32-bit HDR) | PLAN 5280 |
| 1.8.13 | Export and publishing (render queue, short-form, media QC, background/batch/network render, direct publishing, auto-chapters, metadata privacy) | PLAN 5320 |
| 1.8.14 | Extreme resolution (16K/32K offline; starts with a go/no-go) | PLAN 5360 |
| 1.8.15 | Stabilization 2 (no new features) | PLAN 5400 |
| 1.8.16 | Documents depth | PLAN 5440 |
| 1.8.17 | Capture depth | PLAN 5480 |
| 1.8.18 | Motion tracking + privacy redaction + unified subject model | PLAN 5520 |
| 1.8.19 | Connect: Explorer | PLAN 5560 |
| 1.8.20 | Connect: Chrome + watch folders (+ stock media, Chrome clipper) | PLAN 5600 |
| 1.8.21 | Project management + extensions (+ workflow builder, review/approval, rights, templates, OpenFX, shot lists, cloud backup, calendar) | PLAN 5640 |
| 1.8.22 | Live Studio integration (+ show control, production timeline, presentation/performance playback, post-stream package) | PLAN 5680 |
| 1.8.23 | Image live links + photo to motion | PLAN 5720 |
| 1.8.24 | Image AI + interop (generative fill, batch, PSD, AI culling, sky, content credentials) | PLAN 5760 |
| 1.9.0 | Final polish and full coverage audit (hardware panels, audio description) | PLAN 5900 |
| 1.9.1+ | Security review, licensing, signing, manual/website, repo backup, 1.0 | PLAN 6200 |

Future plans (not scheduled): FUTURE-PLANS.md.

## Architecture programme (owner-approved 2026-11-06 04:28)
Runs alongside the releases above; see ARCHITECTURE-TARGET-2026-11-06.md and ARCHITECTURE-PROGRAMME.md (written by 3412m). Gates G-DATA, G-MIGRATE, G-MEDIA and G-GPU need owner approval before any production migration. Estimates (4-7 months of foundational work; 1.0 may move 2-4 months) are planning estimates only.
