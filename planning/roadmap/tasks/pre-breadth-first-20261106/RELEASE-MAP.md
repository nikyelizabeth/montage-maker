# Release map (authoritative, updated 2026-11-06 03:26 PT; "Music expansion" inserted as 1.6.13, later 1.6.x +1)
Owner 2026-11-06 02:21: "make releases so more features come out sooner; still focus on full suite and save usage". Releases target about 6-8 feature tasks, split by user-visible slice; every release keeps its full QA gate. Published versions never change.

Version numbers in older addenda, OWNER-REORDER and notes are SUPERSEDED by this map: resolve them by MILESTONE NAME (e.g. "shared colour model", "AI foundation", "Auto Montage"), never by the old number. When a planner splits a release, it updates this file and shifts later unpublished PLAN versions consistently.

| Version | Milestone | Status |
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
| 1.6.13 | Music expansion: creative effects pack, clip launcher, wavetable/FM/granular synths, racks/splits, MIDI FX rack, vocal harmonizer/doubler/vocoder, scoring to picture, tempo ramps, sound design from anything (MS) | PLAN 3699z0 |
| 1.6.14 | Documents workspace + chord track/arranger + notation view | PLAN 3700 |
| 1.6.15 | AI foundation (providers, model manager, upscaling, analysis cache, scene detection, local runtimes, smart search, audio-to-MIDI, drum replacement) | PLAN 3800 |
| 1.6.16 | Capture engine | PLAN 3900 |
| 1.6.17 | Shared colour model (+ lens correction, LUT export, RAW/HEIC) | PLAN 4000 |
| 1.6.18 | Shared effects and motion library (+ graph editor, brand kit, particles/3D titles) | PLAN 4100 |
| 1.6.19 | Shared layers, masks, compositing (+ adjustment layers) | PLAN 4200 |
| 1.6.20 | Stabilization (no new features) | PLAN 4300 |
| 1.6.21 | Advanced timeline part 1 (+ speed ramps, shortcut editor/keymaps) | PLAN 4400 |
| 1.6.22 | Advanced timeline part 2 + multicam | PLAN 4450 |
| 1.6.23 | Captions, text-based editing, podcast mode (+ translation, script-to-rough-cut) | PLAN 4500 |
| 1.6.24 | Audio + Auto Montage (+ AI mix tools, audio quantize, creative effects, licence-gated AI music) | PLAN 4600 |
| 1.6.25 | Advanced AI (+ morph cut, AI dubbing, AI routing, AI project actions) | PLAN 4700 |
| 1.6.26 | Motion tracking + privacy redaction | PLAN 4800 |
| 1.6.27 | Export, render queue, short-form toolkit, background/batch/network rendering | PLAN 4900 |
| 1.6.28 | Connect: Explorer | PLAN 5000 |
| 1.6.29 | Connect: Chrome + watch folders | PLAN 5050 |
| 1.6.30 | Project management, review, archive, extensions API, template packs, OpenFX, shot lists, cloud backup | PLAN 5100 |
| 1.6.31 | Final polish, hardware panels, audio description, full coverage audit | PLAN 5200 |
| 1.7.0-1.7.3 | Live Studio | PLAN 5300-5600 |
| 1.8.0-1.8.4 | Image Studio | PLAN 5700-6100 |
| 1.9.x | Commercial readiness, 1.0 | PLAN 6200 |

Note: if splits push 1.6.x past 1.6.30 (it is now 1.6.31 for final polish), the never-published retired numbers 1.6.31-1.6.39 may be used in order only after checking that no tag, GitHub release or draft with that number exists.
Future plans (not scheduled): FUTURE-PLANS.md.
