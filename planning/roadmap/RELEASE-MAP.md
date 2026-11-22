# Release map (authoritative, updated 2026-11-06 04:20 PT; 1.8.x renumbered with Linked variations, Audio post-production and Localization added)
Owner 2026-11-06 03:35: breadth first (every studio gets a solid core early), then depth; every studio >= 9 at 1.0 (G9 gap-closers). See OWNER-BREADTH-FIRST-2026-11-06.txt. Releases target about 6-8 feature tasks; planners split by user-visible slice and update this file. Version numbers in older addenda/notes are superseded: resolve by MILESTONE NAME. Published versions never change.

> **Manager 2026-11-18 22:06 PT (owner OK 22:01 "do what you think is best"): actual shipped numbering is one ahead of the rows below after the 1.6.12 split.** Shipped: 1.6.14 = Pro DAW editing row (1.6.13 below), 1.6.15 = Combined music+video (1.6.14 row), 1.6.16 = Music-video tools (1.6.15 row). Next, SWAPPED for speed: **1.6.17 = Core editing workflow** (1.6.17 row; mostly built already), **1.6.18 = AI foundation** (1.6.16 row), **1.6.19 = Shared colour** (1.6.18 row). Later rows shift by one accordingly.

| Version | Milestone | Queue |
|---|---|---|
| 1.6.0-1.6.6 | Foundations ... recording/encrypted takes | published (1.6.6 on 2026-11-06) |
| 1.6.7 | MIDI recording + piano roll + built-in synth; crash diagnostics; versioned files + backups; dependency hygiene + budgets | 3410-3428 |
| 1.6.8 | Quantize/groove, chord pads, sampler, drum rack, sample browser, mixer strip basics + fader feel/multi-strip/trim/touch, clip gain, pan law, tuner/metronome, 16-16384-frame buffers + 176.4/192 kHz (device-dependent) + recording latency preset | 3430-3448 |
| 1.6.9 | Patterns/arrangement, MIDI files, freeze/bounce + real-time bounce, song format + stems, i18n foundation, 3-platform CI, Send feedback, demo | 3450-3499 |
| 1.6.10 | Multicore audio engine (design+benchmark first); Plugins: VST3 scan/hosting/state/editors, strip inserts/sends, Linux + macOS beta downloads | 3520-3559 |
| 1.6.11 | Plugins pro: PDC, plugin isolation modes (shared/grouped/individual), multi-output instruments, Mackie/HUI control surfaces, performance panel + dropout diagnostics, automation, MIDI learn, MPE, time-stretch/pitch, comping, monitoring/cue mixes, Ableton Link, MIDI clock | 3560-3599 |
| Foundations | Montage Core contracts, composition, CIR, formal time, transactional state, reproducible execution, capability backends, self-describing platform — scope from 3514q, owner-approved (owner 2026-11-09 16:15 "I want this done"). Stage 1 (FC1–FC6) done; milestone = S1 exit (FS1z) + S2 contracts (FS2a–d), proposed 2026-11-12, awaiting owner yes — see FOUNDATIONS-MILESTONE.md | PLAN 3599f → FOUNDATIONS-MILESTONE.md |
| 1.6.12 | Mix and master (owner 2026-11-12: Combined moved to 1.6.14, DAW-gap tier 1 to 1.6.13): Plugin formats AU/CLAP/LV2; then VCA + macros + modulation system with channel strip; Mastering, key/tempo detection, onboarding, channel strip, snapshots, loudness targets, DME stems, loops, stem exchange, reference matching, Send-to foundation, transpose; + recording extras (loop polish, resampling, hardware inserts, input presets), CD/DDP mastering, convolution reverb, Acoustic Space Designer, universal modulation design (owner 2026-11-11) | PLAN 3600 |
| (prototype) | GPU compositor feasibility (disabled; go/no-go before 1.6.16) | PLAN 3699y0 |
| (evaluation) | Shared text layout (TextSpec, golden tests; G-TEXT before 1.6.15) | PLAN 3899y0 |
| (prototype) | Capture & crash-safe recording (paths A/B/C, torture lab; G-CAPTURE before 1.6.17) | PLAN 4099y0 |
| (evaluation) | Document editing model + pagination/PDF (G-DOCS before 1.6.18) | PLAN 4199y0 |
| 1.6.13 | Pro DAW editing (split from 1.6.12, owner 2026-11-12): DAW-gap rounds 1-3 tier 1 - retrospective MIDI, strip silence, track presets, offline processing, group edit/quantize, crossfade editor, low-latency mode, track import/export, audio/phase alignment, beat mapping, clip gain envelopes, pencil, record-safe, scale-aware piano roll, multi-clip MIDI, synced preview, anticipative processing, inactive tracks, automation follows clips/write to selection, snap to transients, note repeat, disk streaming, audio-to-MIDI command | proposed 3619t/u/v |
| 1.6.14 | Combined music + video (shared project model, actions, Send-to, one transport, combined mix, record video, cache/freeze, welcome) | proposed R13 (03-R13-combined) |
| 1.6.15 | Music-video tools + polish (beat/tempo analysis, cut to beat, anchors, music-driven visuals, lyrics, transpose, loop browser/downloads, stem exchange, accessibility, budgets, help/demo/tutorials/what's new) | proposed R14 (04-R14-analysis-ux) |
| 1.6.16 | AI foundation (providers, model manager, upscaling, analysis cache, scene detection, local runtimes, smart search, search everything, performance modes, audio-to-MIDI, drum replacement, dictation, read-aloud, AI helpers, table read, grammar, translation) | PLAN 3700 | (renumbered 2026-11-12, was 1.6.13)
| 1.6.17 | Core editing workflow (moved earlier by owner 2026-11-12): source/program monitors, 3/4-point editing, trim mode, match frame, J/L cuts, subclips/range markers, disable clip, edit index, keyboard-first editing; editor entry points (Quick / Story / Timeline) design (owner sign-off before build); sync lock, slow-motion conform, per-lane meters, clip normalize + gate, marker export, burn-in, generators, credits, waveform zoom | PLAN 3799; proposed tasks in planning/replan/proposed-tasks/1.6.17/ (3799a01-3799a99) |
| 1.6.18 | Shared colour model (+ lens correction, LUT export, RAW/HEIC) | PLAN 3800 | (renumbered 2026-11-12, was 1.6.14)
| 1.6.19 | Shared effects and motion library (+ custom transition builder, motion paths, text on path, frame-rate conversion, film-look effects, effect presets, shape layers (owner 2026-11-12), graph editor, brand kit, particles/3D titles, preset browser, auto-zoom) | PLAN 3900 | (renumbered 2026-11-12, was 1.6.15)
| 1.6.20 | Shared layers, masks, compositing (+ depth effects (portrait blur, fog, parallax), simple photo relight (step 1, works with or without the depth pack), rolling-shutter fix, luma key, garbage mattes, hyperlapse, video noise reduction, shot matching (owner 2026-11-12), adjustment layers, split-screen/PiP templates) | PLAN 4000 | (renumbered 2026-11-12, was 1.6.16)
| 1.6.21 | Capture engine core (+ scheduled recording (owner 2026-11-12), game capture, separate audio tracks, markers/save-last, profiles, quick trim, Mac/Linux parity, 4K60 budget) | PLAN 4100 | (renumbered 2026-11-12, was 1.6.17)
| 1.6.22 | Documents core (+ mind maps, math/LaTeX (owner 2026-11-12), script mode, timecode links, lyrics, speaking time, outline, versions, backlinks, tasks, chord track, PDF annotate/sign) | PLAN 4200 | (renumbered 2026-11-12, was 1.6.18)
| 1.7.0 | Live Studio core (+ browser sources, per-source filters, virtual camera, privacy curtain, templates, blur, auto-framing) | PLAN 4300 |
| 1.7.1 | Live broadcasting (+ OBS import, setup wizard, adaptive bitrate, health, chat/alerts, markers, scheduled) | PLAN 4400 |
| 1.7.2 | Image Studio core (+ quick edit, culling/ratings, sync edits, metadata privacy, keymaps, large-image budget) | PLAN 4500 |
| 1.7.3 | Image for creators (retouch, masks, brushes, merges, thumbnail maker, social templates, filter set) | PLAN 4600 |
| 1.7.4 | Stabilization (no new features) | PLAN 4700 |
| (prototype) | Adaptive Audio Scheduling (real-time + pre-processing paths; go/no-go before 1.8.7) | PROTO 4799y0 |
| 1.8.0 | Advanced timeline part 1 (+ speed ramps, shortcut editor, freeze/reverse) | PLAN 4800 |
| 1.8.1 | Advanced timeline part 2 + multicam | PLAN 4840 |
| 1.8.2 | Pro ingest, interchange and offline-to-online conforming (OTIO, FCPXML, EDL, AAF where licensed; verified offload; timecode/waveform sync; recorder matching; proxies; conform) | PLAN 4880 |
| 1.8.3 | Captions, text-based editing, podcast mode, take stacks (+ translation, script-to-rough-cut, burned-in subtitles, storyboard, script-to-caption, brainstorm) | PLAN 4920 |
| 1.8.4 | Linked variations (master + YouTube/vertical/lyric/teaser/clean versions with inheritance and overrides) + project branching (owner 2026-11-11) | PLAN 4960 |
| 1.8.4b (after 1.8.4; runner version set by the manager at prep, no free semver slot) | 3D compositing (3D layers, cameras, lights/shadows, glTF + OBJ models, PBR, depth of field, motion blur, text/shape extrusion, track hand-off consumer) + node-based compositing view + expressions (owner 2026-11-12 04:43 and 19:07 PT) | PLAN 4990 done: tasks 4998a-4998zd, gates 4999a-d in replan/proposed-tasks/1.8.4b/ |
| 1.8.5 | Audio + Auto Montage (+ AI mix tools, audio quantize, creative audio effects, licence-gated AI music) | PLAN 5000 |
| 1.8.6 | Live Studio pro (+ smart creator lights, live captions, auto switching, graphics panel, soundboard, Stream Deck, guests, instant replay) | PLAN 5040 |
| 1.8.7 | Music expansion (ARA2, expression maps, notation view, groove extraction, effects pack, clip launcher, synths, racks, MIDI FX, harmonizer, scoring to picture, tempo ramps, DAW import; + guitar tabs/chord diagrams, microtonal tunings, modular builder slice (owner 2026-11-11)) | PLAN 5080 |
| 1.8.8 | Immersive audio (object authoring, 3D panner, binaural monitoring, ADM BWF, calibration; Dolby only if licensed) | PLAN 5120 |
| 1.8.9 | Audio post-production (ADR, Foley, SFX spotting, dialogue conforming, cue sheets, DME delivery; + spectral repair, owner 2026-11-12) | PLAN 5160 |
| 1.8.10 | Advanced AI (+ continuity assistant, morph cut, dubbing, routing, project actions, songwriting helpers, practice mode, quick actions) | PLAN 5200 |
| 1.8.11 | Localization part A (language versions as linked variations: titles, graphics, captions, change tracking, per-language export presets, help/demo) | PLAN 5240 done: tasks 5242-5252, gates 5273/5275/5276/5277 in queue |
| 1.8.11b (after 1.8.11; runner version set by the manager at prep, no free semver slot) | Localization part B (voice-over/dubbing with consent, per-language audio mixes, voice/mix change tracking and export, UX-11 right-to-left shell + studios, maintenance, help/demo) | tasks 5277za-5277zi, gates 5277zw/zx/zy in queue, 5277zz R-release in queue-hold until prep |
| 1.8.11c (after 1.8.11b; runner version set by the manager at prep, no free semver slot) | Game Audio G1: game asset manifest contract, batch game-ready exports, asset validation, SFX variation generator, seamless loop + ambience designer (offline), help/demo | PLAN 5260 done: tasks 5278a1-5278a6, gates 5278aw/ax/ay in queue, 5278az R-release in queue-hold until prep |
| 1.8.11d | Game Audio G2: Unity/Unreal/Godot export profiles, dialogue line database, Whisper alignment + takes, dialogue bank export, help/demo | tasks 5278b1-5278b5, gates 5278bw/bx/by in queue, 5278bz in queue-hold |
| 1.8.11e | Game Audio G3: adaptive music model + open JSON format, designer, game-state simulator, stems + definition export, help/demo | tasks 5278c1-5278c5, gates 5278cw/cx/cy in queue, 5278cz in queue-hold |
| 1.8.11f | Game Audio later: engine licence check, engine bridges (per engine, only if licence `go`), cinematic round-trip, 3D acoustic environments (offline bake), help/demo. NOT our own runtime, no Wwise/FMOD/console SDKs (owner 2026-11-11) | tasks 5278d1-5278d5, gates 5278dw/dx/dy in queue, 5278dz in queue-hold; later milestones 1.8.12+ not renumbered |
| 1.8.12 | Image design (typography, paths, styles, mockups, print, collage, vector, pixel art, animated, 16/32-bit HDR) | PLAN 5280 |
| 1.8.13 | Export and publishing (+ player: casting, media keys, subtitle timing/styling, visualizer, lyrics, mini-player; render queue, short-form, media QC, background/batch/network render, direct publishing, auto-chapters, metadata privacy) | PLAN 5320 |
| 1.8.14 | Extreme resolution (16K/32K offline; starts with a go/no-go) | PLAN 5360 |
| 1.8.15 | Stabilization 2 (no new features) | PLAN 5400 |
| 1.8.16 | Documents depth (+ Word track changes, footnotes/citations, page layout, tables/formulas + Sheet docs + Excel xlsx/csv, equations, EPUB/ODT; split into slices) | PLAN 5440 |
| 1.8.17 | Capture depth | PLAN 5480 |
| (prototype) | End-to-end encrypted co-editing (Documents first; go/no-go) | PROTO 5519y0 |
| 1.8.18 | Motion tracking + privacy redaction + unified subject model | PLAN 5520 |
| 1.8.19 | Connect: Explorer | PLAN 5560 |
| 1.8.20 | Connect: Chrome + watch folders (+ ad/tracker blocking, find in page, reader mode, web PiP, page translation; + stock media, Chrome clipper) | PLAN 5600 |
| 1.8.21 | Project management + extensions (+ workflow builder, review/approval, rights, templates, OpenFX, shot lists, cloud backup, calendar) | PLAN 5640 |
| 1.8.22 | Live Studio integration (+ show control, production timeline, presentation/performance playback, post-stream package) | PLAN 5680 |
| 1.8.23 | Image live links + photo to motion | PLAN 5720 |
| 1.8.24 | Image AI + interop (+ tethered shooting, AVIF/JPEG XL/HEIC export, .8bf plugins if licensable; generative fill, batch, PSD, AI culling, sky, content credentials) | PLAN 5760 |
| 1.8.25 | Sheets Studio (full spreadsheet workspace: pivot tables, broad functions, charts, conditional formatting, high-fidelity xlsx/csv/ods) | PLAN 5800 |
| 1.8.26 | Stage Studio (theatre + musicals: stage/libretto formats, prompt book, QLab-style cue player, rehearsal tools, production paperwork, surtitles, projection) | PLAN 5898 |
| 1.8.27 | Lighting Studio (fixture library/patch, programmer, effects, cue stacks, DAW/timecode sync, 2D/3D visualizer, USB DMX/Art-Net/sACN) | PLAN 5899 |
| 1.8.28 | DJ Studio (decks, DJ mixer, hot cues/loops/FX, real-time stems, library + Rekordbox/Traktor/Serato import, controllers, mix recording/streaming/VJ) | PLAN 5899zzz |
| 1.9.0 | Final polish and full coverage audit (+ UI translations: 10 languages, then right-to-left; hardware panels, audio description) | PLAN 5900 |
| 1.9.1+ | Security review, licensing, signing, manual/website, repo backup, 1.0 | PLAN 6200 |

Future plans (not scheduled): FUTURE-PLANS.md.

## Architecture programme (owner-approved 2026-11-06 04:28)
Runs alongside the releases above; see ARCHITECTURE-TARGET-2026-11-06.md and ARCHITECTURE-PROGRAMME.md (written by 3412m). Gates G-DATA, G-MIGRATE, G-MEDIA and G-GPU need owner approval before any production migration. Estimates (4-7 months of foundational work; 1.0 may move 2-4 months) are planning estimates only.

## UX quality addendum (owner-approved 2026-11-07 04:56 PT)
See ADDENDUM-UX-QUALITY-2026-11-07.md. 1.6.8: 3435h3 accessibility + errors/empty states. 1.6.9: 3463 speed budgets + skeleton loading, 3464 autosave/crash recovery/snapshots, 3465 cross-app hand-off. 1.6.10: 3554b shortcut presets/editor, 3554c in-app help, 3554d notifications centre.

## UI/UX excellence directive (owner 2026-11-07 05:05)
DIRECTIVE-2026-11-07-ui-ux-excellence.md. 1.6.8 adds 3435f1 audit+inventory, 3435f2 component library+tokens, 3435f3 extensible registries, 3435h4 studio organization pass, 3435h5 qa:ui gate (permanent release gate).

## Combined music-video addendum (owner 2026-11-07 05:22)
ADDENDUM-COMBINED-MUSIC-VIDEO-2026-11-07.md, CM-1..CM-8, planned into 1.6.12 with the combined model.

ADDENDUM-STUDIO-CONSISTENCY-2026-11-07.md: SU-1..3 in 1.6.8 (3444a2), SU-4 + Documents/Browser/Player upgrades in 1.6.12, other studios in their own plans.

PLAN-INTERCHANGEABLE-STUDIOS-2026-11-07.md: Media tools merge + studio contract/show-file spec in 1.6.10 (3554i, 3554j); cue track v1 + contract adoption 1.6.12; show-file sections 1.6.13 (gated); modes v1 + shared clock 1.7.0; remaining studios 1.8.x.

ADDENDUM-GAPS-2026-11-07.md: 1.6.10 adds 3554l (Settings + hardware setup), 3554m (Library + Export screens), 3554n (Mix view + plug-in manager); MIDI files / freeze / stems are the existing 1.6.9 tasks 3451-3453 (3554k superseded); later items in PLAN 1.6.12/1.6.13/1.6.14/1.6.16/1.7.0.
| (parallel, groundwork now) | Cloud + Web groundwork (owner 2026-11-12): E2E sync specs, AWS reference architecture + cost model (not deployed), sync engine core offline; then Phase 1 own-cloud sync, Phase 2 web/phone dashboard, Phase 4 Mirage Web local-first; Phase 3 Mirage Cloud on AWS after owner approves accounts/costs/pricing | roadmap/ADDENDUM-CLOUD-AND-WEB-2026-11-12.md |
