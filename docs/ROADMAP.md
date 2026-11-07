# Montage Maker roadmap (approved 2026-11-04)

## Current release map (authoritative breadth-first milestones, 2026-11-06 04:20 PT)

Source: [RELEASE-MAP.md](roadmap/RELEASE-MAP.md). Resolve old addendum versions by milestone; published versions stay fixed.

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


## Music improvements (planned)

Source: [Music Studio improvements](roadmap/ADDENDUM-MUSIC-PLUS-2026-11-06.txt). Music expansion is now 1.8.7 (MS-1/2/3/6/7/8/9/11/12); reference matching MS-5 stays in Mastering 1.6.12; editable-MIDI AI helpers MS-4 and practice/transcribe MS-10 land in Advanced AI 1.8.10. These are planned requirements, with RT-safe DSP, licence-clean presets/samples, preview and undo.

## Breadth-first suite requirements (planned)

[Owner breadth-first decision](roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt) supplies G9-LIVE-1..3, G9-IMG-1..4, G9-DOC-1..4 and G9-CAP-1..4: solid studio cores before depth rounds. [Suite-wide features](roadmap/ADDENDUM-SUITE-WIDE-2026-11-06.txt) supplies SW-1..10: history/health in Documents 1.6.18; licence tracking in AI foundation 1.6.13; hardware dashboard in capture 1.6.17; markers in compositing 1.6.16; templates in Image 1.7.3; storage/accessibility in stabilization 1.7.4; DAW import in Music expansion 1.8.7; natural-language actions in Advanced AI 1.8.10.

All 25 entries remain planned. Protected histories/scans/caches stay encrypted; cleanup/restore preview and confirmation preserve originals. Browser sources are sandboxed, OBS import never runs plugins, and recording/performance gates remain mandatory. G9 depth versions resolve by milestone: Image design 1.8.12, Documents depth 1.8.16, Capture depth 1.8.17.

FP-34 web plus desktop stays future and unscheduled after 1.0. Desktop remains primary for 1.x; shared-core/platform-interface readiness is documented without starting hosted implementation or buying services.

## Reconciliation commitments (planned)

[Review hardening](roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt) preserves recovery drills, plugin containment, precise cloud modes and requirement reconciliation. Immersive audio is scheduled at 1.8.8 and extreme offline resolution at 1.8.14 with go/no-go first; Dolby capabilities remain licence-gated. [Suite principles](roadmap/ADDENDUM-SUITE-PRINCIPLES-2026-11-06.txt), [professional workflows](roadmap/ADDENDUM-PRO-WORKFLOW-2026-11-06.txt) and [production features](roadmap/ADDENDUM-PRODUCTION-FEATURES-2026-11-06.txt) are inventoried as planned, except explicitly future PW-7 and PF2-5. Production timeline is an integrated view in Live integration 1.8.22, using the common clock rather than a new studio.

## Earlier maps and notes (superseded; retained for traceability)


Master plan after 1.6.1. Approved by the owner on 2026-11-04. Permanent references in [roadmap/](roadmap/):
- [RECONCILIATION-2026-11-04.md](roadmap/RECONCILIATION-2026-11-04.md): old-to-new mapping, dependencies, blockers, task counts.
- [feature-inventory.csv](roadmap/feature-inventory.csv): every old and new feature (one row each) with status, evidence, new release/task, acceptance pointer, dependencies, security notes. **Look up a feature here first.**
- [DIRECTIVE-2026-11-04.txt](roadmap/DIRECTIVE-2026-11-04.txt): the owner's requirements (section B = 1.6.2 UI cleanup; D = per-release requirements).
- [DECISIONS-2026-11-04.txt](roadmap/DECISIONS-2026-11-04.txt): the owner's decisions and the 02:53 addendum.
- [ADDENDUM-DAW-v2-2026-11-04.txt](roadmap/ADDENDUM-DAW-v2-2026-11-04.txt) and [DAW-TRACEABILITY-2026-11-04.md](roadmap/DAW-TRACEABILITY-2026-11-04.md): the owner's 03:40 PT DAW / adaptive-shell addendum (CSV rows SH-1..3, BR-1, DAW-B..G). It added DAW releases 1.6.5–1.6.9 and shifted every later release by +5 (final 1.6.25).
- [ADDENDUM-PLAYER-2026-11-04.txt](roadmap/ADDENDUM-PLAYER-2026-11-04.txt): the owner's 03:03 PT integrated media player addendum (CSV rows MP-1..MP-4). It shifted every release from the old 1.6.4 onward by one; numbering in the table below is current, and other documents written earlier in the day (RECONCILIATION, DIRECTIVE, DECISIONS) may still use the pre-addendum numbers.

If this file and the directive disagree about detail, the directive and the original task files in `planning/queue-hold/` win. Nothing may be silently dropped: a feature that moves is changed in the CSV, never deleted.

## Capture improvements (planned, current milestone mapping)

Source: [Capture improvements](roadmap/ADDENDUM-CAPTURE-PLUS-2026-11-06.txt). The authoritative release map resolves older version references by milestone.

- 1.6.17 capture core: CP-2..6, CP-8..11 and CP-13 (separate tracks, markers/encrypted save-last buffer, scrolling capture, quick clips, history, mic cleanup, profiles, timed/gameplay capture and designer tools). Scope may split under the normal release rule and G-CAPTURE applies.
- 1.6.15 shared effects: CP-1 editable tutorial auto-zoom with Preview/Export parity.
- 1.8.18 tracking/privacy redaction: CP-7 local detection with proposed redactions reviewed before saving.
- 1.8.13 export: CP-12 recording chapters.

All remain planned. Explicit action/OS permission, visible recording and immediate Stop, no protected-content bypass, encrypted protected storage/buffers, per-profile history and honest platform limits apply throughout.

## Live Studio improvements (planned, current milestone mapping)

Source: [Live Studio improvements](roadmap/ADDENDUM-LIVE-PLUS-2026-11-06.txt). Its older stage numbers resolve through the authoritative release map: core 1.7.0 (LV-4/6/7/10/13a), broadcasting 1.7.1 (LV-1/2/12/13b), pro 1.8.6 (LV-3/8/9/11/14), integration 1.8.22 (LV-5/15). All 16 inventory entries remain planned.

Live encoding/network work never waits on the DAW thread. Local AI has resource budgets and a visible safe fallback; platform keys stay in the OS keyring. Platform actions require user enablement and terms compliance, publication requires confirmation, and protected-content guards apply.

## Image Studio improvements (planned, current milestone mapping)

Source: [ADDENDUM-IMAGE-PLUS-2026-11-06.txt](roadmap/ADDENDUM-IMAGE-PLUS-2026-11-06.txt). Older release numbers resolve by milestone through the authoritative release map.

- 1.7.2: IG-2 Photo culling and ratings.
- 1.7.2: IG-4 Copy/paste and sync edits.
- 1.7.2: IG-5 Before/after compare.
- 1.7.2; 1.8.13 (suite export): IG-6 Metadata privacy on export (suite-wide rule; Video side lands in the Export release).
- 1.7.2: IG-11 History snapshots.
- 1.7.2: IG-14 Modern formats.
- 1.7.3: IG-1 Local adjustment masks.
- 1.8.12: IG-7 Social post templates and carousel splitter (Instagram post/story/carousel and other formats; split a wide image into slides with safe margins)..
- 1.8.12: IG-8 Collage and grid maker (layouts, spacing, borders, auto-fill from a selection)..
- 1.8.12: IG-12 Vector shape tools.
- 1.8.12: IG-15 Pixel art mode.
- 1.8.23: IG-9 Photo to motion.
- 1.8.24: IG-3 AI culling.
- 1.8.24: IG-10 Sky replacement.
- 1.8.24: IG-13 Content credentials (C2PA) for AI-edited images, optional and off by default for non-AI edits; records which AI steps were applied..

Non-destructive; originals preserved; shared foundations; local licence-checked labelled AI; protected catalogs/previews/masks/caches encrypted. All entries remain planned; no implemented journey is claimed.

## Documents improvements (planned, current milestone mapping)

Source: [ADDENDUM-DOCS-PLUS-2026-11-06.txt](roadmap/ADDENDUM-DOCS-PLUS-2026-11-06.txt). Older release numbers resolve by milestone through the authoritative release map.

- 1.6.18: DO-3 Linked notes and backlinks.
- 1.6.18: DO-4 Task lists with due dates.
- 1.6.18: DO-5a Web clipper (in-app browser).
- 1.6.18: DO-9 Import from other apps.
- 1.6.18: DO-10 Tags and smart folders.
- 1.6.18: DO-12 Present mode.
- 1.6.18: DO-13 Sketch and handwriting.
- 1.6.18: DO-14 Writing goals and stats.
- 1.6.13: DO-6 Table read.
- 1.6.13: DO-7 Grammar and style checker.
- 1.6.13: DO-11 Document translation.
- 1.8.3: DO-1 Script-to-caption alignment.
- 1.8.3: DO-8 Brainstorm board.
- 1.8.20: DO-5b Web clipper (Chrome extension).
- 1.8.21: DO-2 Script breakdown.

Protected documents/links/tags/tasks/boards encrypted and profile-local; local licence-checked engines; per-document provider permission; source URLs/dates retained; originals unchanged. All entries remain planned; no implemented journey is claimed.

## Release order

## Current release map (owner-approved smaller releases, 2026-11-06 02:30)

Connected-suite/studio requirements and release hygiene are preserved in [connected suite](roadmap/ADDENDUM-CONNECTED-SUITE-2026-11-06.txt) and [release hygiene](roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt). All remain planned unless separately evidenced:

- 1.6.14: CX-1 Search everything (AI foundation release).
- 1.6.26: CX-2 Direct publishing (Export release).
- 1.6.28: CX-3 Stock media library (Connect.
- 1.6.17: CX-4 Unified preset browser (Shared effects release).
- 1.6.12; each later studio: CX-5 "Send to" between studios (Mastering + music+video release, then each new studio adds its targets).
- 1.6.29: CX-6 Settings export/import (Project management release).
- 1.6.29: CX-7 Content calendar (Project management release).
- 1.6.14: CX-8 Performance modes (AI foundation release, with hardware-adaptive work).
- 1.6.18: ST-1 Video.
- 1.6.22: ST-2 Video.
- 1.6.20: ST-3 Video.
- 1.6.11: ST-4 Music.
- 1.6.12: ST-5 Music.
- 1.6.11: ST-6 Music.
- 1.7.0: ST-7 Live.
- 1.7.1: ST-8 Live.
- 1.6.15: ST-9 Capture.
- 1.6.15: ST-10 Capture.
- 1.8.0: ST-11 Image.
- 1.6.14: ST-12 Documents.
- 1.6.7 onward; first implementation and each QA: PQ-8 Dependency hygiene (every release).
- 1.6.7 (3422 measurements); every release QA: PQ-9 Performance budgets (every release).
- 1.9.x before 1.0: PQ-10 Security review before 1.0.
- 1.9.x: PQ-11 User manual and simple website.
- 1.9.x; owner location required: PQ-12 Repository backup.

PQ-8/PQ-9 are standing release gates: refresh within current majors before new release work; audit reachable critical/high shipping vulnerabilities; measure committed reference/low-end budgets and compare at QA (default10% tolerance). No invented budget or advisory clearance. The directive arrived after1.6.7 D0-D2 began; queued3422 performs its first baseline/hygiene work before that release gate. Future releases apply it from their first implementation task.

Documents/Image additions from [the approved addendum](roadmap/ADDENDUM-DOCS-IMAGE-2026-11-06.txt) remain planned and resolve by the current milestone map:

- 1.6.13: DC-1 Script/screenplay mode.
- 1.6.13: DC-2 Timecode links.
- 1.6.13: DC-3 Lyrics mode.
- 1.6.13: DC-4 Speaking-time estimate.
- 1.6.13: DC-6 Outline sidebar.
- 1.6.13: DC-8 Comments and suggestions.
- 1.6.13: DC-9 Per-document version history.
- 1.6.13: DC-10 Templates.
- 1.6.13: DC-12 Embedded media.
- 1.6.13: DC-13 Focus/typewriter mode..
- 1.6.13: DC-14 Styled export.
- 1.6.14: DC-5 Creator AI helpers.
- 1.6.14: DC-11 Dictation.
- 1.6.22: DC-7 Storyboard board.
- 1.8.0: IM-2 Smart objects and smart filters (non-destructive scale/transform/effects, editable later; linked or embedded sources)..
- 1.8.0: IM-3 Artboards and multi-size export.
- 1.8.0: IM-14 Layer comps (saved visibility/position/style states)..
- 1.8.0: IM-15 Colour tools.
- 1.8.1: IM-5 Liquify and face-aware retouch + portrait touch-up presets (natural limits by default)..
- 1.8.1: IM-6 Perspective warp and puppet warp..
- 1.8.1: IM-7 Advanced brush engine.
- 1.8.1: IM-10 Photo merges.
- 1.8.2: IM-1 Thumbnail maker.
- 1.8.2: IM-11 Animated images.
- 1.8.2: IM-12 Mockups.
- 1.8.2: IM-13 Print tools.
- 1.8.4: IM-4 Generative fill/expand (licence-gated model or the user's provider; outputs labelled AI-generated)..
- 1.8.4: IM-8 Recorded actions and batch processing (record steps, replay on many images)..
- 1.8.4: IM-9 Full layered PSD import/export (layers, masks, text as far as a licence-clean library allows; unsupported features reported, never silently dropped)..

[RELEASE-MAP.md](roadmap/RELEASE-MAP.md) is authoritative by milestone name. It supersedes every older numeric mapping below; published1.6.0-1.6.6 is unchanged. Owner split MIDI across1.6.7-1.6.9 and plugins across1.6.10-1.6.11; Combined is1.6.12, Documents1.6.13, final polish1.6.30. Full QA gates remain per release. Earlier plan task locations are historical; current planning queue numbers in the table win.

+| Version | Milestone | Status |
|---|---|---|
| 1.6.0-1.6.5 | Foundations, player, essential editing, Music Studio foundation | published |
| 1.6.6 | Recording, audio editing, mixer base, encrypted takes | published 2026-11-06 |
| 1.6.7 | MIDI recording + piano roll + built-in synth; crash diagnostics; versioned files + rolling backups | tasks 3410-3428 |
| 1.6.8 | Quantize/groove, chord pads/scale lock/arp, sampler, drum rack, sample browser, mixer strip basics, clip gain, pan law, tuner/metronome | tasks 3430-3448 |
| 1.6.9 | Patterns/arrangement, MIDI files, freeze/bounce, song format + stems, i18n foundation, 3-platform CI, Send feedback, demo, music journey 1 | tasks 3450-3499 |
| 1.6.10 | Plugins: VST3 scan/quarantine, hosting, state/missing recovery, editor windows, strip inserts/sends/GR/phase/width, Linux guard, Linux + macOS (beta) downloads | tasks 3520-3559 |
| 1.6.11 | Plugins pro: latency/CPU/PDC, automation, MIDI learn, MPE, time-stretch/pitch, vocal comping, monitoring/cue mixes/talkback | tasks 3560-3599 |
| 1.6.12 | Mastering + music+video (Combined), key/chord/tempo detection, onboarding foundation, channel strip/multiband/snapshots/loudness targets/DME stems, loop library, stem exchange | PLAN 3600 |
| (prototype) | GPU compositor feasibility (disabled; go/no-go before shared compositing) | PLAN 3650 |
| 1.6.13 | Documents workspace + chord track/arranger + notation view | PLAN 3700 |
| 1.6.14 | AI foundation (providers, model manager, upscaling, analysis cache, scene detection, local runtimes, smart search, audio-to-MIDI, drum replacement) | PLAN 3800 |
| 1.6.15 | Capture engine | PLAN 3900 |
| 1.6.16 | Shared colour model (+ lens correction, LUT export, RAW/HEIC) | PLAN 4000 |
| 1.6.17 | Shared effects and motion library (+ graph editor, brand kit, particles/3D titles) | PLAN 4100 |
| 1.6.18 | Shared layers, masks, compositing (+ adjustment layers) | PLAN 4200 |
| 1.6.19 | Stabilization (no new features) | PLAN 4300 |
| 1.6.20 | Advanced timeline part 1 (+ speed ramps, shortcut editor/keymaps) | PLAN 4400 |
| 1.6.21 | Advanced timeline part 2 + multicam | PLAN 4450 |
| 1.6.22 | Captions, text-based editing, podcast mode (+ translation, script-to-rough-cut) | PLAN 4500 |
| 1.6.23 | Audio + Auto Montage (+ AI mix tools, audio quantize, creative effects, licence-gated AI music) | PLAN 4600 |
| 1.6.24 | Advanced AI (+ morph cut, AI dubbing, AI routing, AI project actions) | PLAN 4700 |
| 1.6.25 | Motion tracking + privacy redaction | PLAN 4800 |
| 1.6.26 | Export, render queue, short-form toolkit, background/batch/network rendering | PLAN 4900 |
| 1.6.27 | Connect: Explorer | PLAN 5000 |
| 1.6.28 | Connect: Chrome + watch folders | PLAN 5050 |
| 1.6.29 | Project management, review, archive, extensions API, template packs, OpenFX, shot lists, cloud backup | PLAN 5100 |
| 1.6.30 | Final polish, hardware panels, audio description, full coverage audit | PLAN 5200 |
| 1.7.0-1.7.3 | Live Studio | PLAN 5300-5600 |
| 1.8.0-1.8.4 | Image Studio | PLAN 5700-6100 |
| 1.9.x | Commercial readiness, 1.0 | PLAN 6200 |

## Earlier suite-first maps and placements (superseded 2026-11-06 02:30)

Suite-feature additions are preserved in [ADDENDUM-SUITE-FEATURES](roadmap/ADDENDUM-SUITE-FEATURES-2026-11-06.txt); original suite-order numbers below resolve by milestone through the current release map. All are planned:

- 1.6.11: SF-4 Smart media search.
- 1.6.13: SF-11 Lens correction.
- 1.6.13: SF-12 LUT creation/export.
- 1.6.13: SF-15 RAW and HEIC stills.
- 1.6.14: SF-2 Keyframe graph editor.
- 1.6.14: SF-8 Brand kit.
- 1.6.14: SF-18 Particles and simple 3D titles.
- 1.6.15: SF-3 Adjustment layers.
- 1.6.17: SF-1 Speed ramps and time remapping.
- 1.6.17: SF-7 Keyboard shortcut editor + keymap presets.
- 1.6.19: SF-5 Caption/subtitle translation.
- 1.6.19: SF-9 Script-to-rough-cut.
- 1.6.20: SF-26 AI music generation (gated).
- 1.6.21: SF-10 Morph cut / jump-cut smoothing for talking-head footage (local model or flow-based), previewed, with fallback to a dissolve..
- 1.6.21: SF-17 AI dubbing.
- 1.6.23: SF-6 Short-form toolkit.
- 1.6.23: SF-13 Background rendering.
- 1.6.23: SF-16 Batch processing.
- 1.6.23: SF-30 Network rendering (stretch; may be split out).
- 1.6.26: SF-14 Template packs.
- 1.6.26: SF-25 OpenFX video plugins.
- 1.6.26: SF-27 Shot list and call sheets.
- 1.6.26: SF-31 Optional encrypted cloud backup.
- 1.6.27: SF-24 Hardware editing panels.
- 1.6.27: SF-29 Audio description track.
- 1.7.1: SF-20 Stream chat overlay and alerts using platform APIs and user login; tokens only in OS keyring..
- 1.7.1: SF-28 Scheduled streams and recordings..
- 1.7.2: SF-19 Remote guests via WebRTC; explicit join approval and encrypted transport; recording notice..
- 1.7.2: SF-21 Instant replay/clip buffer with RAM/disk budget and protected encryption..

## Future plans (not scheduled)

Owner approval is required before scheduling [these future ideas](roadmap/FUTURE-PLANS.md). They are preserved, not part of any release gate:

- FP-22: Phone companion app; owner store accounts required.
- FP-23: Phone/tablet remote control with explicit local pairing.
- FP-32: Marketplace after licensing/payment/moderation policy.
- FP-33: Community plugin/extension gallery after signing/review policy.

## Current and historical release maps

Additional owner-approved [mixer/audio](roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt) and [music/feedback/demo](roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt) requirements (2026-11-06) are additive and keep the suite-first numbers:

- 1.6.7: MX-1 Mixer strip basics.
- 1.6.7: MX-3 Clip gain.
- 1.6.7: MX-4 Pan law setting per project (0 / -3 / -4.5 / -6 dB, default documented), applied consistently in playback, bounce and export (tests)..
- 1.6.8: MX-2 Monitoring and cue mixes (sonnet, real-time).
- 1.6.8: MX-5 Strip shows inserts and sends.
- 1.6.9: MX-6 Built-in channel strip.
- 1.6.9: MX-7 Multiband compressor for mastering (3-5 bands, linear-phase option if feasible, latency reported)..
- 1.6.9: MX-8 Mixer snapshots and mix versions.
- 1.6.9: MX-9 Loudness targets per platform.
- 1.6.9: MX-10 Dialogue / music / effects buses and DME stem export for video delivery, mapped automatically in Combined projects..
- 1.6.20: MX-11 Auto gain staging.
- 1.6.20: MX-12 Masking detection.
- 1.6.20: MX-13 Mix and master assistant.
- 1.6.20: MX-14 Audio quantize (beat detective).
- 1.6.20: MX-15 Convolution reverb (user and licence-clean bundled impulse responses), amp and cabinet simulator for direct-input guitar/bass, and vocal chain presets (podcast, rap, singing, voice-over) built from MX-6 processors..
- 1.7.0: MX-16 Live Studio uses the same mixer engine.
- 1.6.7: MU-3 Chord pads and scale lock.
- 1.6.7: MU-7 Tuner and advanced metronome.
- 1.6.8: MU-2 MPE support.
- 1.6.9: MU-4 Loop and one-shot library.
- 1.6.9: MU-9 Stem/project exchange.
- 1.6.10: MU-1 Chord track and arranger.
- 1.6.10: MU-6 Notation view.
- 1.6.11: MU-8 Audio-to-MIDI.
- 1.6.11: MU-5 Drum replacement/triggering.
- 1.6.7: PQ-6 "Send feedback" (Help menu + shortcut).
- every release from 1.6.7: PQ-7 Demo project per release.

Owner-approved suite-first order (2026-11-06) supersedes the historical 1.6.10+ map below. Source: [owner decision](roadmap/OWNER-REORDER-2026-11-06.txt). Published releases and 1.6.6-1.6.9 are unchanged; all held requirements remain. Shared foundations precede studio depth; 1.6.16 is stabilization only. Original addenda are preserved verbatim and their old release references resolve through the owner's mapping.

| Release | Content |
|---|---|
| 1.6.10 | Documents workspace and shared scripts/lyrics/text. |
| 1.6.11 | Shared AI providers/model manager, enhancement foundation, analysis cache, scene/shot detection (NF-3), local runtimes. |
| 1.6.12 | Capture engine, screenshots/crop/frame extraction and region recording; shared with Library and Live. |
| 1.6.13 | Shared colour, LUTs, scopes and HDR/wide gamut for Video, Image and Live. |
| 1.6.14 | Shared effects/motion library for all studios. |
| 1.6.15 | Shared layers, masks and compositing; GPU prototype decision first; offline/cached paths permitted. |
| 1.6.16 | Stabilization only: bugs, performance, docs and test gaps across foundations; no new features. |
| 1.6.17 | Advanced timeline part 1: ripple/roll/slip/slide, J/L, tracks, shortcuts and history; rational frame timing. |
| 1.6.18 | Advanced timeline part 2: compound clips, multiple timelines and multicam; project migration gate. |
| 1.6.19 | Captions/text/templates, text-based editing (NF-2), podcast/interview mode (NF-8). |
| 1.6.20 | Audio/ElevenLabs, authoritative mix migration, Auto Montage (NF-1) and spectral repair (NF-7). |
| 1.6.21 | Advanced AI enhancement, interpolation/restoration, voice isolation, smart reframe and AI project operations/routing. |
| 1.6.22 | Motion tracking (NF-4) and local reviewed privacy redaction (NF-5). |
| 1.6.23 | Export, persistent render queue and batch formats (NF-9), extended/8K/10-bit delivery. |
| 1.6.24 | Connect Explorer integration. |
| 1.6.25 | Connect Chrome/native messaging, watch folders and Browser capture. |
| 1.6.26 | Project management, local review (NF-10), extensions (NF-11), collect/archive (NF-12). |
| 1.6.27 | Final polish, full held-task/feature audit, i18n/help completion and three-platform/hardware matrix. |
| 1.7.x | Live Studio, including NF-13 screen/webcam recording and teleprompter in 1.7.0. |
| 1.8.x | Image Studio, reusing finished shared foundations. |
| 1.9.x | Commercial readiness, licensing/signing and platform beta decisions; purchases require owner. |

PQ-1/PQ-2/PQ-3/PQ-5 foundation remains in 1.6.7; Linux/macOS beta artifacts start in 1.6.8; PQ-4 starts in 1.6.9. Progressive PQ-3/PQ-4 extraction/help and PQ-5 matrix completion move to 1.6.27. Both 1.6.9 and 1.6.18 require atomic backed-up migration, old-format round-trip and safe newer-version refusal tests.

### Historical release map and addendum placement (superseded 2026-11-06)

Platform quality and new-feature addenda are preserved unchanged in [platform quality](roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt) and [new features](roadmap/ADDENDUM-FEATURES-2026-11-05.txt). Their original release numbers below will be mapped by the separately queued owner-approved suite-order documentation task; no approved requirement is removed.

- 1.6.7: PQ-1 local crash diagnostics and reviewable bundle; no automatic upload.
- 1.6.7 before Combined: PQ-2 atomic migrations and rolling encrypted backups with restore-as-copy.
- 1.6.7 and every release through 1.6.25: PQ-3 i18n foundation, English extraction and pseudo-locale checks.
- 1.6.9 and every studio through 1.6.25: PQ-4 local help, onboarding and licensed sample copies.
- 1.6.7/1.6.8/1.6.25/1.9: PQ-5 free three-platform CI, Linux/macOS beta artifacts, hardware audit and signing decision; refuse weak Linux credential storage.
- 1.6.9: NF-6 key/chord/tempo confidence and editable analysis.
- 1.6.12: NF-3 offline scene/shot detection with frame fixtures.
- 1.6.20: NF-1 deterministic Auto Montage through undoable operations.
- 1.6.20: NF-7 nondestructive spectral repair with measured fixtures.
- 1.6.21: NF-2 transcript-based editing with encrypted word timing.
- 1.6.21: NF-8 two-speaker podcast/interview workflow.
- 1.6.22: NF-4 point/planar motion tracking and manual correction.
- 1.6.22: NF-5 local tracked privacy redaction with mandatory review.
- 1.6.23: NF-9 persistent multi-output render queue and batch export.
- 1.6.24: NF-10 local review packages and timestamped feedback.
- 1.6.24: NF-11 sandboxed permission-scoped extension API.
- 1.6.24: NF-12 collect/archive with encrypted protected packages.
- 1.7.0: NF-13 screen/webcam recording and Documents teleprompter.

| Release | Content |
|---|---|
| 1.6.1 | Finish and release (no new features). |
| 1.6.2 | UI/UX refinement: themes/accents, header/menu polish, Inspector, Export step, Media cards/toolbar/virtualisation, Library, Quick Mode, empty states, accessibility baseline, QoL list, detached parity. **Plus the basic integrated media player** (MP-1 task 2112, MP-2 task 2114). Plan: `docs/spec/2026-11-04-ui-cleanup-plan.md`. |
| 1.6.3 | Keyframes + easing, Ken Burns, speed/reverse/freeze, essential ripple/frame trim, blade/select-right, markers, Paste Attributes, Preview quality/proxy badge (old Q2), Project Notes, editing performance. Split if too large. |
| 1.6.4 | **Advanced Media Player** (MP-3): playlists/queue, A/B repeat, frame-by-frame, subtitle/audio track selection, normalization, comparison viewing, send range to Timeline, saved size/position, exports/Jobs/Browser sources. |
| 1.6.5 | **DAW foundation** (DAW-B): engine ADR, native audio process + IPC, device setup/diagnostics, timebases, music project model, New Music Project enabled. Architecture: ARCH-1..5 (timing authority, protocol v2, pipe ACL, analysis model), ARCH-3 spec + benchmark baseline + Preview/Export parity tests (see Architecture foundations). Stage A foundations (ENG-A) follow this release. |
| 1.6.6 | **DAW recording, audio editing, mixer** (DAW-C). |
| 1.6.7 | **DAW MIDI and instruments** (DAW-D). |
| 1.6.8 | **DAW plugins (VST3) and precision editing** (DAW-E). |
| 1.6.9 | **DAW mastering + music/video as one production** (DAW-F; cut-to-beat uses K7 criteria). Combined audio: service is clock master (ARCH-6 step 2). Owner decision point: GPU compositor prototype and go/no-go (ENG-P), decision only. |
| 1.6.10 | Documents workspace + text editor. |
| 1.6.11 | Live capture (livestream recordings open in the unified player, MP-4). Capture (CC-1..6, see [ADDENDUM-CAPTURE](roadmap/ADDENDUM-CAPTURE-2026-11-04.txt)): capture ADR, shared crop editor, frame extraction, screenshots, region recording, privacy/security. Prerequisites for Live Studio (1.7.x) are folded into CC-1 only if the owner approves. |
| 1.6.12 | AI Enhance foundation (enhancement controls reachable from the player, MP-4), plus local AI if low risk. |
| 1.6.13 | Advanced AI Enhance. |
| 1.6.14 | Connect: Explorer integration (Explorer "Open in Montage Maker player", MP-4). |
| 1.6.15 | Connect: Chrome extension, watch folders. Browser capture (CC-7): viewport, selection, full page where feasible, element capture. |
| 1.6.16 | Local AI providers (Ollama, LM Studio), unless folded into 1.6.12, or advanced timeline part 1. |
| 1.6.17 | Advanced timeline (roll/slip/slide, J/L, nesting, multiple timelines, tracks, shortcuts, history). Timeline moves to integer frames at rational fps through timebase.ts (ARCH-1). Timeline frame extraction and crop (CC-8). |
| 1.6.18 | Colour (incl. HDR care). |
| 1.6.19 | Motion + Effects Library (incl. old W1 style presets). |
| 1.6.20 | Audio + ElevenLabs (incl. beat sync, ducking), built on the DAW services (no second audio stack). Mix migration step 3: all projects use the audio service; browser-audio preview mixer and FFmpeg amix retired after parity tests (ARCH-6). |
| 1.6.21 | Captions, documents-to-script, fonts, templates. |
| 1.6.22 | Compositing. |
| 1.6.23 | Export/delivery. Extended formats, batch frame export, crop presets (CC-9). |
| 1.6.24 | Project management + encrypted portable package. |
| 1.6.25 | Performance, fullscreen/guides, full accessibility, multi-display, final regression and coverage of every inventory row, held task and addendum line. Rerun benchmarks and the Preview/Export parity suite as input to the owner's compositor decision (ARCH-8), hardware matrix (HW-1), capture QA suite (CC-10). Carried from 1.6.3: scrub p95 ~180 ms (target 100) and whole-timeline edit step ~17/s (target 30) on the heavy project; see docs/spec/2026-11-04-editing-performance-targets.md. |

The DAW addendum (v2, 03:40 PT) shifted every release from the old 1.6.5 onward by +5 and added SH1/SH2/SH3/BR1 to 1.6.2 (see below). Older text in this file and in RECONCILIATION/DIRECTIVE/DECISIONS may still use earlier numbers; this table is current.

## Three first-class workflows (DAW addendum v2)

Music-only, Video-only and Combined (music + video) are equally valid starting states, not product silos or licence tiers. A user can move between them as a project evolves.

- **Music-only:** Home → New Music Project → Music Studio. Needs no video project. Available when the engine ships (1.6.5); until then every music entry point is behind the `musicStudio` feature flag (off). Never ship empty or mock DAW screens.
- **Video-only:** unchanged montage-first experience (Quick/Advanced). Must not require a DAW, and must not block on DAW plugins/devices or show an empty mixer.
- **Combined:** synchronized Arrangement + video Preview/Timeline; explicit link/attach actions (live link / cached mix / frozen stem shown). Arrives in 1.6.9.
- **Principle (owner, 2026-11-04 03:50): one project, multiple creative workspaces, no loss of work.** Video / Music / Combined are workspaces (views) on one project, not project types. Switching never creates, converts, duplicates, closes or reopens a project and never alters the other side's data. Source: [ADDENDUM-WORKSPACES-2026-11-04.txt](roadmap/ADDENDUM-WORKSPACES-2026-11-04.txt); rules: `docs/spec/2026-11-04-workspace-lifecycle.md`.
- **Project model:** one container with optional video data and optional music data. A `kinds` field, if present, is derived from content on load/save and never blocks a workflow; an absent field means video, so old files are unchanged.
- **1.6.2 work for this:** SH1 Home/project hub + per-profile startup preference (default for existing users stays "Restore last session"); SH2 context-aware navigation and workspace preset model (Music/Combined registered but hidden); SH3 internal music design primitives (track header, channel strip, meters, clip canvases; not exposed); UI7a Inspector selection-kind registry and UI13 docking registry gain DAW extension points; BR1 display name.
- **Brand:** the outward-facing name is **Montage Mirage** (display strings only). appId, productName, install dir, userData paths, updater feed, installer file names, profile directories, crypto contexts and project formats stay unchanged, and an update from 1.6.1 must keep all data.
- **DAW engine ADR (pending, 1.6.5):** JUCE / Tracktion Engine / others evaluated against current official licence terms (no copyleft binding the proprietary app; VST3 SDK MIT notices). Native out-of-process audio service over IPC; the audio thread never depends on the renderer or Preview clock. Any paid licence is recorded and bought later.
- Traceability (requirement → work item → release): [DAW-TRACEABILITY-2026-11-04.md](roadmap/DAW-TRACEABILITY-2026-11-04.md). Source: [ADDENDUM-DAW-v2-2026-11-04.txt](roadmap/ADDENDUM-DAW-v2-2026-11-04.txt). CSV rows SH-1..3, BR-1, DAW-B..G, DAW-OVERLAP.
| 1.7.0-1.7.3 | **Live Studio** (LS-1..4): MVP with local recording; broadcasting (RTMP/RTMPS, keys in OS keyring); Pro (Studio mode, ISO, replay buffer); integration (Music Studio routing, music-reactive visuals, SRT, NDI). Active after 1.6.25 (owner-approved addendum). |
| 1.8.0-1.8.4 | **Image Studio** (IS-1..5): core with VDM and native format; selection and retouch; graphic design; cross-workspace live links; AI and interop. |
| 1.9.x | Commercial readiness: licensing, code signing, beta hardening, 1.0 transition (LIC-*). **Plan only**; nothing is purchased. Last in the order. |

Stage A foundations (ENG-A: visual operation registry, render plan, colour/alpha/resource tiers, asset ids) run between 1.6.5 and 1.6.9. The GPU compositor is a decision only (ENG-P, after 1.6.9), not an authorized implementation.

## Architecture foundations

Source: [ADDENDUM-ARCH](roadmap/ADDENDUM-ARCH-2026-11-04.txt) (owner's eight requirements, rows ARCH-1..8), [ADDENDUM-ENGINE-ARCHITECTURE](roadmap/ADDENDUM-ENGINE-ARCHITECTURE-2026-11-04.txt) (Stage A, GPU prototype, Image Studio placement), [ADDENDUM-HARDWARE-ADAPTIVE](roadmap/ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt) (HW-1), [ADDENDUM-SCALE-FORMATS-AI](roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt) and [ADDENDUM-IMMERSIVE-AUDIO](roadmap/ADDENDUM-IMMERSIVE-AUDIO-2026-11-04.txt). The specs: [rendering architecture](spec/2026-11-04-rendering-architecture.md) (two engines under one coordinator; audio mix-path migration; future compositor design, not authorized), [architecture readiness](spec/architecture-readiness.md) (living limits register and decision log), [timing model](spec/2026-11-04-timing-model.md), [DAW engine ADR](spec/2026-11-04-daw-engine-adr.md). Benchmarks and parity results: [docs/benchmarks/](benchmarks/).

Capture and live: [ADDENDUM-CAPTURE](roadmap/ADDENDUM-CAPTURE-2026-11-04.txt) (CC-1..10) and [ADDENDUM-LIVE-STUDIO](roadmap/ADDENDUM-LIVE-STUDIO-2026-11-04.txt) (LS-1..4).

Why 1.6.2 first: the selection-aware Inspector is where keyframes, colour and audio controls will live; building them into the old long Properties stack would mean moving them twice.

## Owner decisions (2026-11-04)

- **Releases publish automatically after their QA gate** (owner, 2026-11-04 02:53; supersedes the 02:50 rule "ask before each stable publication"). Still never publish with an unresolved critical or high data-loss, security or rendering bug. Implementation tasks need no approval between them.
- **Version numbers:** the unpublished 1.6.31–1.6.39 numbering is retired and must never be published (they would outrank 1.6.10–1.6.19 in semver). Published numbers and updater compatibility are unchanged.
- **Splitting:** smaller, well-tested releases are preferred; add releases when a feature needs it, and preserve all functionality. Candidates: 1.6.3 (11 tasks), 1.6.7/1.6.8 (model and licence work), 1.6.9 (shell extension), 1.6.12 (multiple timelines).
- **Connect** is an optional component of the main installer, with an Explorer-integration on/off toggle. The Chrome extension is a separate optional install, unpacked/developer install first; Chrome Web Store later for the public release (design so the move needs no major rework). Minimal permissions; the extension never sees credentials or keys. Connect must authenticate into encrypted profiles and reach individual Libraries, nested folders and projects.
- **ElevenLabs** is optional and uses each user's own API key only. No bundled key, no cost to Montage Maker, and users are told that ElevenLabs may charge for API use.
- **Local AI (Ollama, LM Studio)** is folded into 1.6.7 only if that is low risk; otherwise it stays in 1.6.11 (CSV rows LA-1..3).
- **Integrated media player** (addendum 03:03 PT): basic player in 1.6.2 (MP1/MP2), advanced player as its own release 1.6.4 (MP-3), later features wire their media into the same player (MP-4); no second player or engine. Source playback never moves the project playhead; protected media only in an unlocked session. Never trade away security, reliability or AI edit permissions to combine tasks.
- **Signing and licensing** are planned now; nothing is purchased or subscribed to. Code signing must be done before a commercial public release. Free/Pro, account entitlements, device approval and account recovery are preserved in the plan (see `docs/spec/2026-11-03-public-1.0-transition.md`).
- **1.6.2** refines the 1.6.1 header, named menus, workspace tabs, contextual toolbar, Command Search and 5-step Quick bar; it does not rebuild them. Light/Dark/Follow System and accent colours are kept.
- **Preservation:** no function may be lost, merged away or downgraded. Every moved control gets a preservation test.

## How releases are split

- Per release: feature tasks, then three gate tasks (qa, prep, release). Tasks are written to the live queue one release at a time, from the CSV rows and the matching `planning/queue-hold/` task text (whose acceptance criteria stay authoritative).
- Release blockers (every release): Preview≠export mismatch; data loss or an old project failing to load/save/upgrade; any protected-data leak across lock/decoy/hidden boundaries; a failing test in the clean main checkout; updater regression; a half-wired (inert) feature.
- Gate: qa-engineer + senior-engineer review, in-app checks (100/150/200% DPI, detached windows, two profiles, encrypted/hidden limits, old project formats, real save/reload/export, frame/audio comparisons, failed save/interruption/update-while-busy), clean-checkout `npm test`.
- Split tasks (E1 → 1.6.3 + 1.6.12; Q4 → 1.6.2 + 1.6.20) are checked as a union of the original criteria at the later gate. If a release is split, following releases may be renumbered; published numbers never change.

## Where each feature lives

`docs/roadmap/feature-inventory.csv`: `Feature ID`, original source (the `planning/queue-hold/` task file for old features), status (a–f as in the directive), evidence, new release/task, acceptance pointer, dependencies, security notes. Row groups: K/M/C/E/A/T/X/W/O/P/Q (old queue), UI-1..13 (1.6.2), MP-1..4 (1.6.2 / 1.6.4 / later), ED-* (1.6.3), DOC (1.6.5), LC (1.6.6), AE (1.6.7–8), CN (1.6.9–10), LA, TL-MT, MO-FX, AU-EL, CA-*, CO-HDR, PM-PKG, PF-*, LIC-*.

## Held queue

The 85 old task files (1.6.2–1.6.39) were moved, not deleted, to `planning/queue-hold/`; a full copy is in `planning/backups/plan-20261104-0245/`. Keep both until the 1.6.20 gate confirms every CSV row is covered.
