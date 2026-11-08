# Task

Status: queued
Model: haiku
Id: PLAN-1.8.5

## Goal
BREADTH-FIRST ORDER OVERRIDE (owner 2026-11-06 03:35; planning/roadmap/RELEASE-MAP.md and planning/roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt): this file is now release **1.8.5 Music expansion** (source: 3699z0-PLAN-1.6.13.md). This override wins over any version number, file-number range or gate name further down. Version numbers inside notes below come from earlier maps: resolve them by milestone name through RELEASE-MAP.md.
File names: tasks 5051-5070 (steps of 1-5), review `5071-REVIEW-1.8.5.md`, gates `5072-QA-1.8.5.md`, `5073-prep-1.8.5.md`, `5074-R-release-1.8.5.md` (Kind: release, Version: 1.8.5). If this release must be split, the second part uses prefixes `5074za`, `5074zb` ... with gates `5074zw-REVIEW`, `5074zx-QA`, `5074zy-prep`, `5074zz-R-release`, and RELEASE-MAP.md is updated.

Write the queue task files for release **1.6.13 Music expansion** (planning only, no product code). New milestone approved by the owner 2026-11-06 03:25 (planning/roadmap/ADDENDUM-MUSIC-PLUS-2026-11-06.txt): MS-1 creative effects pack, MS-2 clip launcher, MS-3 wavetable/FM/granular synths + EP/organ/strings presets, MS-6 racks/layers/splits, MS-7 MIDI effects rack, MS-8 vocal harmonizer/doubler/vocoder, MS-9 scoring to picture, MS-11 tempo ramps, MS-12 sound design from anything. Sources: that addendum, docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt, ADDENDUM-AUDIO-MIXER-2026-11-06.txt (MX rules), planning/roadmap/RELEASE-MAP.md, ARCHITECTURE-READINESS.md. Real-time DSP tasks are sonnet. This release is larger than the size target: split it by user-visible slice (e.g. effects + racks/MIDI FX first, instruments + clip launcher second, vocal/scoring/tempo/sound design third) and update RELEASE-MAP.md.

## How
1. Audit first: for each feature, grep the code and CHECKLIST for what already exists (several are partly built); tasks add only what is missing. This release builds on the finished earlier layers: reuse them, never build a second version.
2. OLD features (IDs like K1, E2, A3 ...): copy the original file from `planning/queue-hold/` VERBATIM into the new task (keep every acceptance line), adding only a header `Release: 1.6.13` and a `Preservation:` note. Split rows (E1, Q4) take their half and quote the full original.
3. NEW features: one task per 1-3 hours of work, each with a concrete goal, acceptance criteria, tests, in-app check, security notes from the CSV.
4. File names: prefixes 3699za, 3699zb, 3699zc ... (letters after "3699z", in execution order; never plain 36xx numbers, which belong to 1.6.12 and the GPU prototype), ASCII, format like `planning/queue/2050-UI7b-inspector-migrate.md` (Status: queued, Model: sonnet, Id, Goal, Rules: preserve functions, reuse existing systems, tests, one commit, never touch master/tags/main checkout).
5. End with three gate files modelled on `planning/queue/` 1.6.2 ones (if gone, on `planning/backups/`): `3699zx-QA-1.6.13.md` (qa-engineer + senior-engineer + in-app checks + Preview/export compare + two profiles + DPI + old projects), `3699zy-prep-1.6.13.md`, `3699zz-R-release-1.6.13.md` (Kind: release, Version: 1.6.13; publishes automatically after the gate passes).
6. If the release is too big (> ~8 feature tasks or risky; owner 2026-11-06: smaller releases preferred so features come out sooner: split by user-visible slice, update planning/roadmap/RELEASE-MAP.md, and shift later unpublished PLAN versions consistently), say so in the report and propose a split (owner approved splitting; do not renumber published versions).
7. Write `planning/REPORT.md` listing every task file and which CSV rows each covers (100% of the scope). Commit nothing (planning/ is gitignored).

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Hygiene/demo (owner 2026-11-06): PQ-8 dependency refresh first, audit:release + bench:budgets in QA, PQ-7 demo project, PQ-3/PQ-4 help + i18n tasks, all three platforms.

Ordering note: this PLAN file is named 3699z0 so it runs only after 3699-R-release-1.6.12. If you split this release, use further letter prefixes (3699zq..3699zw for the second part's tasks with its gates just before 3699zx) and update RELEASE-MAP.md.

Suite-wide (owner 2026-11-06 03:38; planning/roadmap/ADDENDUM-SUITE-WIDE-2026-11-06.txt): also write tasks for SW-5 import from other DAWs (partial, with report).

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt): QA gates run RH-1 restore + crash drills (long randomized run in stabilization releases); plugin/extension/browser-source work follows RH-2; anything cloud/web follows the RH-3 encryption model.
