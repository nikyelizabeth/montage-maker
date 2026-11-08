# Task

Status: queued
Model: haiku
Id: PLAN-1.6.31

## Goal
Write the queue task files for release **1.6.31 Final polish and coverage** (planning only, no product code). Suite-first order (owner 2026-11-06, planning/roadmap/OWNER-REORDER-2026-11-06.txt - read it first). Scope: Q1 Q3 Q4 GATES-OLD PF-SCALE PF-MD DAW-G; performance, accessibility, i18n completion (PQ-3), novice journeys and help coverage (PQ-4), all-platform matrix (PQ-5), crash/backup regression (PQ-1/2), NF-1..13 coverage audit. Sources: `docs/roadmap/feature-inventory.csv` rows for that scope (their 'New release' column is being updated to the new numbers; if it still shows an old number, use the old->new map in the reorder file); `docs/ROADMAP.md`; `docs/roadmap/DIRECTIVE-2026-11-04.txt` section D; `docs/roadmap/DECISIONS-2026-11-04.txt`; the addenda in planning/roadmap/ (old version numbers there map through the reorder file).
Final coverage task: verify every row of docs/roadmap/feature-inventory.csv and every file in planning/queue-hold/ is implemented or explicitly deferred with the owner's decision; only then may planning/queue-hold be archived (never deleted).

## How
1. Audit first: for each feature, grep the code and CHECKLIST for what already exists (several are partly built); tasks add only what is missing. This release builds on the finished earlier layers: reuse them, never build a second version.
2. OLD features (IDs like K1, E2, A3 ...): copy the original file from `planning/queue-hold/` VERBATIM into the new task (keep every acceptance line), adding only a header `Release: 1.6.31` and a `Preservation:` note. Split rows (E1, Q4) take their half and quote the full original.
3. NEW features: one task per 1-3 hours of work, each with a concrete goal, acceptance criteria, tests, in-app check, security notes from the CSV.
4. File names: 4-digit prefixes from 5210 to 5290 in steps of 5 or 10, ASCII, format like `planning/queue/2050-UI7b-inspector-migrate.md` (Status: queued, Model: sonnet, Id, Goal, Rules: preserve functions, reuse existing systems, tests, one commit, never touch master/tags/main checkout).
5. End with three gate files modelled on `planning/queue/` 1.6.2 ones (if gone, on `planning/backups/`): `5297-QA-1.6.31.md` (qa-engineer + senior-engineer + in-app checks + Preview/export compare + two profiles + DPI + old projects), `5298-prep-1.6.31.md`, `5299-R-release-1.6.31.md` (Kind: release, Version: 1.6.31; publishes automatically after the gate passes).
6. If the release is too big (> ~8 feature tasks or risky; owner 2026-11-06: smaller releases preferred so features come out sooner: split by user-visible slice, update planning/roadmap/RELEASE-MAP.md, and shift later unpublished PLAN versions consistently), say so in the report and propose a split (owner approved splitting; do not renumber published versions).
7. Write `planning/REPORT.md` listing every task file and which CSV rows each covers (100% of the scope). Commit nothing (planning/ is gitignored).

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Carried from old PLAN-1.6.25 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): DAW addendum (owner 03:40): the final coverage also checks every requirement line in docs/roadmap/DAW-TRACEABILITY-2026-11-04.md and addendum section 7.

Carried from old PLAN-1.6.25 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Architecture addendum (owner-approved 2026-11-04 16:27; read planning/roadmap/ADDENDUM-ARCH-2026-11-04.txt and docs/spec/2026-11-04-timing-model.md / 2026-11-04-rendering-architecture.md once they exist): rerun the ARCH-3 benchmarks and parity suite on the same fixtures, compare with the 1.6.5 baseline, and write docs/benchmarks/compositor-decision-input.md (numbers, parity gaps, risks) as the input for the owner's shared-compositor decision. Do not implement the compositor.

Carried from old PLAN-1.6.25 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Capture & Crop addendum (owner 2026-11-04 16:57; read planning/roadmap/ADDENDUM-CAPTURE-2026-11-04.txt, or docs/roadmap/ once copied): add CC-10: the owner capture QA suite (10 acceptance tests in the addendum) plus capture performance and failure-case tests; report untested hardware/platforms as untested. Model routing: haiku by default; sonnet for native capture, capture IPC/permissions, protected-media handling and the release QA.

Carried from old PLAN-1.6.25 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Hardware accessibility (owner 2026-11-04 17:33; planning/roadmap/ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt): hardware-matrix benchmarks on low/mid/high machines (startup, idle RAM/CPU, interaction latency, preview fps, export throughput, VRAM, image-edit latency, audio xruns, dropped live frames, thermal throttling, disk/cache, large Libraries); tested vs estimated clearly separated; performance regression thresholds where measurable.

Carried from old PLAN-1.6.25 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Scalability/formats/AI (owner 2026-11-04 17:41; planning/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt): hardware matrix includes 4K/8K proxy editing, multichannel audio, many cameras/tracks; capacity estimates shown to users must be measured.

Carried from old PLAN-1.6.25 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Architecture readiness (owner 2026-11-04 18:20; planning/roadmap/ARCHITECTURE-READINESS.md): update planning/roadmap/ARCHITECTURE-READINESS.md (copy in docs/spec) with measured results: max practical resolution per stage on each test machine, AI throughput per backend, interpolation quality samples.

Carried from old PLAN-1.6.25 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Out-of-core readiness (owner 2026-11-04 18:28; planning/roadmap/ARCHITECTURE-READINESS.md "Update 18:40"): add tile-seam, colour (deltaE), HDR, alpha, bit-depth and AI/interpolation quality checks to the hardware matrix per the readiness document criteria; update the capability register TESTED column.

Carried from old PLAN-1.6.25 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): complete i18n extraction of all remaining strings + pseudo-locale audit (PQ-3); novice first-hour journeys and help coverage audit for every visible feature (PQ-4); all-platform matrix for Windows, Linux and macOS builds (PQ-5; Linux/macOS ship from 1.6.8); crash/diagnostics and backup/restore regression in the hardware matrix (PQ-1/2).

Carried from old PLAN-1.6.25 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): New features (owner 2026-11-05 22:19; planning/roadmap/ADDENDUM-FEATURES-2026-11-05.txt): include NF-1..13 in the final coverage audit.

Mixer and audio (owner 2026-11-06 02:10; planning/roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt): include MX-1..16 in the final coverage audit.

Music extras (owner 2026-11-06 02:12; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt): include MU-1..9 and PQ-6/PQ-7 in the final coverage audit.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Suite features (owner 2026-11-06 02:19; planning/roadmap/ADDENDUM-SUITE-FEATURES-2026-11-06.txt): also write tasks for SF-24 hardware editing panels and SF-29 audio description track; and include SF-1..31 in the final coverage audit.

Release map (owner 2026-11-06 02:30): planning/roadmap/RELEASE-MAP.md is authoritative; resolve any version number in addenda or notes by milestone name through it. Small releases save usage this way: QA always reruns the full automated suites, but reviewer agents focus on this release's diff plus regression results.

Documents/Image (owner 2026-11-06 02:29; planning/roadmap/ADDENDUM-DOCS-IMAGE-2026-11-06.txt): also write tasks for include DC-1..14 in the final coverage audit (IM items are audited in 1.8.x).

Connected suite (owner 2026-11-06 02:36; planning/roadmap/ADDENDUM-CONNECTED-SUITE-2026-11-06.txt): also write tasks for include CX-1..8 and ST-1..12 in the final coverage audit.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.

Capture improvements (owner 2026-11-06 03:19; planning/roadmap/ADDENDUM-CAPTURE-PLUS-2026-11-06.txt): also write tasks for include CP-1..13 in the final coverage audit and the CC-10 capture QA suite.

Documents improvements (owner 2026-11-06 03:23; planning/roadmap/ADDENDUM-DOCS-PLUS-2026-11-06.txt): also write tasks for include DO-1..14 in the final coverage audit.

Music improvements (owner 2026-11-06 03:25; planning/roadmap/ADDENDUM-MUSIC-PLUS-2026-11-06.txt): also write tasks for include MS-1..12 in the final coverage audit.
