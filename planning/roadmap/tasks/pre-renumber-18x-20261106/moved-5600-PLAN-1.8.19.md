# Task

Status: queued
Model: haiku
Id: PLAN-1.8.19

## Goal
BREADTH-FIRST ORDER OVERRIDE (owner 2026-11-06 03:35; planning/roadmap/RELEASE-MAP.md and planning/roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt): this file is now release **1.8.19 Live Studio integration** (source: 5600-PLAN-1.7.3.md). This override wins over any version number, file-number range or gate name further down. Version numbers inside notes below come from earlier maps: resolve them by milestone name through RELEASE-MAP.md.
File names: tasks 5605-5640 (steps of 1-5), review `5645-REVIEW-1.8.16.md`, gates `5647-QA-1.8.16.md`, `5648-prep-1.8.16.md`, `5649-R-release-1.8.16.md` (Kind: release, Version: 1.8.19). If this release must be split, the second part uses prefixes `5649za`, `5649zb` ... with gates `5649zw-REVIEW`, `5649zx-QA`, `5649zy-prep`, `5649zz-R-release`, and RELEASE-MAP.md is updated.

Write the queue task files for release **1.7.3 Live Studio Stage 4 Deep Mirage integration** (planning only, no product code). Source (authoritative): `docs/roadmap/ADDENDUM-LIVE-STUDIO-2026-11-04.txt` (or planning/roadmap/ if not yet copied), section for 1.7.3; also the Capture & Crop addendum, the architecture addendum, docs/ROADMAP.md, feature-inventory rows LS-*, and the reports of earlier releases.

## How
1. Audit what exists (code, previous 1.7.x releases, 1.6.15 capture/recorder work); add only what is missing; reuse the capture-source model, recorder, protected-content guard, preview shader code and shared layout maths, keyring, redaction, jobs, encrypted Library.
2. One task per 1-3 hours of work, each with goal, acceptance criteria copied from the addendum, tests, in-app checks, security notes. Keep unfinished parts behind a liveStudio feature flag; never mark a mock as done; never claim device/platform support that was not tested.
3. Live engine runs in its own process; live audio never blocks the DAW real-time thread (non-blocking tap only).
4. Separate automated tests from the physical-hardware checklist (cameras, capture cards, real stream endpoints) and report hardware items as untested until really run.
5. Model choice: haiku by default; sonnet for the live engine/process, encoders, network/streaming, stream keys and credentials, protected content, IPC, and release QA. End with a sonnet review task of the release's haiku work, then QA, prep and release (Kind: release, Version: 1.7.3) as in earlier releases. Put the commit rule into every generated task: commit finished work on develop with a message in the git log style after the relevant tests pass.
6. Number generated tasks between 5601 and 5699.

Version note (owner 17:35): Live Studio is 1.7.x and runs after 1.6.29; commercial readiness (licensing, signing, 1.0 transition) moved to 1.9.x after Image Studio. Visual tools in Live use the operation registry (SA1) with live-safe capability only.

Hardware accessibility (owner 17:33): tier features by measured hardware class (camera count, resolutions, tile sizes) with automatic limits and clear messages; offline fallbacks where real-time is impossible; never require a GPU for core features.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4, once its foundation exists in 1.6.12) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Suite-first order (owner 2026-11-06; planning/roadmap/OWNER-REORDER-2026-11-06.txt): this studio now follows 1.6.31 and reuses the finished shared foundations: 1.6.14 Documents, 1.6.15 AI foundation, 1.6.16 capture engine, 1.6.17 colour, 1.6.18 effects, 1.6.19 compositing, 1.6.26 tracking. Map any old 1.6.10+ number in notes or addenda through that file.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.

Live improvements (owner 2026-11-06 03:21; planning/roadmap/ADDENDUM-LIVE-PLUS-2026-11-06.txt): also write tasks for LV-5 post-stream package and LV-15 chat commands/polls (off by default).
If this release exceeds the size target, split it by user-visible slice and update planning/roadmap/RELEASE-MAP.md (later unpublished 1.7.x numbers shift).

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt): QA gates run RH-1 restore + crash drills (long randomized run in stabilization releases); plugin/extension/browser-source work follows RH-2; anything cloud/web follows the RH-3 encryption model.

Pro workflow (owner 2026-11-06 04:06; planning/roadmap/ADDENDUM-PRO-WORKFLOW-2026-11-06.txt): also write tasks for PW-8 live performance and show control (OSC, MIDI cues, cue lists/show sequences, song-driven visual/camera/lyrics/lighting triggers, DMX via Art-Net/sACN, blackout/panic, rehearsal) and the Universal creative timeline 'Production timeline' view (music, video, graphics, lyrics, subtitles, camera and live cues on the common clock).
