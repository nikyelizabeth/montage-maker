# Task

Status: queued
Model: haiku
Id: PLAN-1.8.10

## Goal
BREADTH-FIRST ORDER OVERRIDE (owner 2026-11-06 03:35; planning/roadmap/RELEASE-MAP.md and planning/roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt): this file is now release **1.8.10 Export and publishing** (source: 4900-PLAN-1.6.27.md). This override wins over any version number, file-number range or gate name further down. Version numbers inside notes below come from earlier maps: resolve them by milestone name through RELEASE-MAP.md.
File names: tasks 5201-5218 (steps of 1-5), review `5219-REVIEW-1.8.8.md`, gates `5220-QA-1.8.8.md`, `5221-prep-1.8.8.md`, `5222-R-release-1.8.8.md` (Kind: release, Version: 1.8.10). If this release must be split, the second part uses prefixes `5222za`, `5222zb` ... with gates `5222zw-REVIEW`, `5222zx-QA`, `5222zy-prep`, `5222zz-R-release`, and RELEASE-MAP.md is updated.

Write the queue task files for release **1.6.27 Export and delivery** (planning only, no product code). Suite-first order (owner 2026-11-06, planning/roadmap/OWNER-REORDER-2026-11-06.txt - read it first). Scope: W2-W4 O1-O4, NF-9 render queue and batch export (uses 1.6.25 smart reframe), 4K/8K, 10/12-bit, 4:2:2/4:4:4, multichannel audio export (Scale addendum). Sources: `docs/roadmap/feature-inventory.csv` rows for that scope (their 'New release' column is being updated to the new numbers; if it still shows an old number, use the old->new map in the reorder file); `docs/ROADMAP.md`; `docs/roadmap/DIRECTIVE-2026-11-04.txt` section D; `docs/roadmap/DECISIONS-2026-11-04.txt`; the addenda in planning/roadmap/ (old version numbers there map through the reorder file).

## How
1. Audit first: for each feature, grep the code and CHECKLIST for what already exists (several are partly built); tasks add only what is missing. This release builds on the finished earlier layers: reuse them, never build a second version.
2. OLD features (IDs like K1, E2, A3 ...): copy the original file from `planning/queue-hold/` VERBATIM into the new task (keep every acceptance line), adding only a header `Release: 1.6.27` and a `Preservation:` note. Split rows (E1, Q4) take their half and quote the full original.
3. NEW features: one task per 1-3 hours of work, each with a concrete goal, acceptance criteria, tests, in-app check, security notes from the CSV.
4. File names: 4-digit prefixes from 4910 to 4990 in steps of 5 or 10, ASCII, format like `planning/queue/2050-UI7b-inspector-migrate.md` (Status: queued, Model: sonnet, Id, Goal, Rules: preserve functions, reuse existing systems, tests, one commit, never touch master/tags/main checkout).
5. End with three gate files modelled on `planning/queue/` 1.6.2 ones (if gone, on `planning/backups/`): `4997-QA-1.6.27.md` (qa-engineer + senior-engineer + in-app checks + Preview/export compare + two profiles + DPI + old projects), `4998-prep-1.6.27.md`, `4999-R-release-1.6.27.md` (Kind: release, Version: 1.6.27; publishes automatically after the gate passes).
6. If the release is too big (> ~8 feature tasks or risky; owner 2026-11-06: smaller releases preferred so features come out sooner: split by user-visible slice, update planning/roadmap/RELEASE-MAP.md, and shift later unpublished PLAN versions consistently), say so in the report and propose a split (owner approved splitting; do not renumber published versions).
7. Write `planning/REPORT.md` listing every task file and which CSV rows each covers (100% of the scope). Commit nothing (planning/ is gitignored).

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Carried from old PLAN-1.6.23 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Capture & Crop addendum (owner 2026-11-04 16:57; read planning/roadmap/ADDENDUM-CAPTURE-2026-11-04.txt, or docs/roadmap/ once copied): add CC-9 extended capture/export formats, batch frame export, crop presets, remembered regions, letterbox detection. Model routing: haiku by default; sonnet for native capture, capture IPC/permissions, protected-media handling and the release QA.

Carried from old PLAN-1.6.23 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Scalability/formats/AI (owner 2026-11-04 17:41; planning/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt): 4K/8K and beyond where encoders allow; 10/12-bit and 4:2:2/4:4:4 delivery codecs after licence checks; multichannel audio export; metadata preservation; proxy-based editing for footage the machine cannot play natively.

Carried from old PLAN-1.6.23 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Architecture readiness (owner 2026-11-04 18:20; planning/roadmap/ARCHITECTURE-READINESS.md): delivery beyond hardware limits: per-codec maximums from the limits register; image-sequence and intermediate outputs for 16K+; never claim 16K/32K playback or hardware encode.

Carried from old PLAN-1.6.23 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Out-of-core readiness (owner 2026-11-04 18:28; planning/roadmap/ARCHITECTURE-READINESS.md "Update 18:40"): large still/sequence output streams tiles or rows to disk (libvips tiled TIFF/BigTIFF, sequential PNG); storage preflight before rendering; video deliverables only within encoder/codec limits.

Carried from old PLAN-1.6.23 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): New features (owner 2026-11-05 22:19; planning/roadmap/ADDENDUM-FEATURES-2026-11-05.txt): write tasks for NF-9 render queue and batch export.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Suite features (owner 2026-11-06 02:19; planning/roadmap/ADDENDUM-SUITE-FEATURES-2026-11-06.txt): also write tasks for SF-6 short-form toolkit, SF-13 background rendering, SF-16 batch processing, SF-30 network rendering (stretch; propose a split if too big).

Release map (owner 2026-11-06 02:30): planning/roadmap/RELEASE-MAP.md is authoritative; resolve any version number in addenda or notes by milestone name through it. Small releases save usage this way: QA always reruns the full automated suites, but reviewer agents focus on this release's diff plus regression results.

Connected suite (owner 2026-11-06 02:36; planning/roadmap/ADDENDUM-CONNECTED-SUITE-2026-11-06.txt): also write tasks for CX-2 direct publishing.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.

Capture improvements (owner 2026-11-06 03:19; planning/roadmap/ADDENDUM-CAPTURE-PLUS-2026-11-06.txt): also write tasks for CP-12 auto-chapters from recordings.

Image improvements (owner 2026-11-06 03:22; planning/roadmap/ADDENDUM-IMAGE-PLUS-2026-11-06.txt): also write tasks for IG-6 metadata privacy on export for video/audio exports (strip GPS/device metadata by default, option to keep/edit).

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt): QA gates run RH-1 restore + crash drills (long randomized run in stabilization releases); plugin/extension/browser-source work follows RH-2; anything cloud/web follows the RH-3 encryption model.

Pro workflow (owner 2026-11-06 04:06; planning/roadmap/ADDENDUM-PRO-WORKFLOW-2026-11-06.txt): also write tasks for PW-3 full delivery preflight and media QC (levels/gamut, loudness and clipping, silence, black/frozen frames, flash warnings, safe zones, target-unsupported effects, aspect/frame-rate checks, QC report attached to exports, safe one-click fixes).
