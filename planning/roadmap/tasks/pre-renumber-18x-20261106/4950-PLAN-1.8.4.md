# Task

Status: queued
Model: haiku
Id: PLAN-1.8.4

## Goal
BREADTH-FIRST ORDER OVERRIDE (owner 2026-11-06 03:35; planning/roadmap/RELEASE-MAP.md and planning/roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt): this file is now release **1.8.4 Audio and Auto Montage** (source: 4600-PLAN-1.6.24.md). This override wins over any version number, file-number range or gate name further down. Version numbers inside notes below come from earlier maps: resolve them by milestone name through RELEASE-MAP.md.
File names: tasks 4955-4990 (steps of 1-5), review `4995-REVIEW-1.8.4.md`, gates `4997-QA-1.8.4.md`, `4998-prep-1.8.4.md`, `4999-R-release-1.8.4.md` (Kind: release, Version: 1.8.4). If this release must be split, the second part uses prefixes `4999za`, `4999zb` ... with gates `4999zw-REVIEW`, `4999zx-QA`, `4999zy-prep`, `4999zz-R-release`, and RELEASE-MAP.md is updated.

Write the queue task files for release **1.6.24 Audio and Auto Montage** (planning only, no product code). Suite-first order (owner 2026-11-06, planning/roadmap/OWNER-REORDER-2026-11-06.txt - read it first). Scope: K7 K8 A1-A4 AU-EL1..2 DAW-OVERLAP on the DAW services, NF-1 Auto Montage, NF-7 spectral audio repair. Sources: `docs/roadmap/feature-inventory.csv` rows for that scope (their 'New release' column is being updated to the new numbers; if it still shows an old number, use the old->new map in the reorder file); `docs/ROADMAP.md`; `docs/roadmap/DIRECTIVE-2026-11-04.txt` section D; `docs/roadmap/DECISIONS-2026-11-04.txt`; the addenda in planning/roadmap/ (old version numbers there map through the reorder file).

## How
1. Audit first: for each feature, grep the code and CHECKLIST for what already exists (several are partly built); tasks add only what is missing. This release builds on the finished earlier layers: reuse them, never build a second version.
2. OLD features (IDs like K1, E2, A3 ...): copy the original file from `planning/queue-hold/` VERBATIM into the new task (keep every acceptance line), adding only a header `Release: 1.6.24` and a `Preservation:` note. Split rows (E1, Q4) take their half and quote the full original.
3. NEW features: one task per 1-3 hours of work, each with a concrete goal, acceptance criteria, tests, in-app check, security notes from the CSV.
4. File names: 4-digit prefixes from 4610 to 4690 in steps of 5 or 10, ASCII, format like `planning/queue/2050-UI7b-inspector-migrate.md` (Status: queued, Model: sonnet, Id, Goal, Rules: preserve functions, reuse existing systems, tests, one commit, never touch master/tags/main checkout).
5. End with three gate files modelled on `planning/queue/` 1.6.2 ones (if gone, on `planning/backups/`): `4697-QA-1.6.24.md` (qa-engineer + senior-engineer + in-app checks + Preview/export compare + two profiles + DPI + old projects), `4698-prep-1.6.24.md`, `4699-R-release-1.6.24.md` (Kind: release, Version: 1.6.24; publishes automatically after the gate passes).
6. If the release is too big (> ~8 feature tasks or risky; owner 2026-11-06: smaller releases preferred so features come out sooner: split by user-visible slice, update planning/roadmap/RELEASE-MAP.md, and shift later unpublished PLAN versions consistently), say so in the report and propose a split (owner approved splitting; do not renumber published versions).
7. Write `planning/REPORT.md` listing every task file and which CSV rows each covers (100% of the scope). Commit nothing (planning/ is gitignored).

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Carried from old PLAN-1.6.20 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): DAW addendum (owner 03:40): the DAW ships in 1.6.5-1.6.9 before this release. Implement these old audio features (A1-A4, K7, K8, ElevenLabs) on the shared DAW audio services and mixer where they exist; no second audio stack. Keep every original acceptance line.

Carried from old PLAN-1.6.20 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Architecture addendum (owner-approved 2026-11-04 16:27; read planning/roadmap/ADDENDUM-ARCH-2026-11-04.txt and docs/spec/2026-11-04-timing-model.md / 2026-11-04-rendering-architecture.md once they exist): mix-path migration step 3: all projects use the audio service for preview audio and export mix; retire the browser-audio preview mixer and FFmpeg amix mix only after the parity tests pass, keeping a fallback for machines without the service. ElevenLabs/beat sync/ducking build on the same path and the ARCH-2 analysis tracks.

Carried from old PLAN-1.6.20 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): New features (owner 2026-11-05 22:19; planning/roadmap/ADDENDUM-FEATURES-2026-11-05.txt): write tasks for NF-1 Auto Montage (on beat sync, NF-3, NF-6) and NF-7 spectral audio repair.

Mixer and audio (owner 2026-11-06 02:10; planning/roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt): also write tasks for MX-11 auto gain staging, MX-12 masking detection, MX-13 mix and master assistant, MX-14 audio quantize, MX-15 convolution reverb + amp/cab sim + vocal chain presets. If the release exceeds the size limit, propose the split as the template says.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Suite features (owner 2026-11-06 02:19; planning/roadmap/ADDENDUM-SUITE-FEATURES-2026-11-06.txt): also write tasks for SF-26 AI music generation (licence-gated; hidden unless the licence check passes).

Release map (owner 2026-11-06 02:30): planning/roadmap/RELEASE-MAP.md is authoritative; resolve any version number in addenda or notes by milestone name through it. Small releases save usage this way: QA always reruns the full automated suites, but reviewer agents focus on this release's diff plus regression results.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt): QA gates run RH-1 restore + crash drills (long randomized run in stabilization releases); plugin/extension/browser-source work follows RH-2; anything cloud/web follows the RH-3 encryption model.
