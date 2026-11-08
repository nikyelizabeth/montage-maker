# Task

Status: queued
Model: haiku
Id: PLAN-1.6.25

## Goal
Write the queue task files for release **1.6.25** (planning only, no product code). Sources: `docs/roadmap/feature-inventory.csv` rows whose 'New release' is 1.6.25; `docs/ROADMAP.md`; `docs/roadmap/DIRECTIVE-2026-11-04.txt` section D; `docs/roadmap/DECISIONS-2026-11-04.txt`. Also add a final coverage task: verify every row of docs/roadmap/feature-inventory.csv and every file in planning/queue-hold/ is implemented or explicitly deferred with the owner's decision; only then may planning/queue-hold be archived (never deleted).

## How
1. Audit first: for each feature, grep the code and CHECKLIST for what already exists (several are partly built); tasks add only what is missing.
2. OLD features (IDs like K1, E2, A3 ...): copy the original file from `planning/queue-hold/` VERBATIM into the new task (keep every acceptance line), adding only a header `Release: 1.6.25` and a `Preservation:` note. Split rows (E1, Q4) take their half and quote the full original.
3. NEW features: one task per 1-3 hours of work, each with a concrete goal, acceptance criteria, tests, in-app check, security notes from the CSV.
4. File names: 4-digit prefixes from 5210 to 5290 in steps of 5 or 10, ASCII, format like `planning/queue/2050-UI7b-inspector-migrate.md` (Status: queued, Model: sonnet, Id, Goal, Rules: preserve functions, reuse existing systems, tests, one commit, never touch master/tags/main checkout).
5. End with three gate files modelled on `planning/queue/` 1.6.2 ones (if gone, on `planning/backups/`): `5297-QA-1.6.25.md` (qa-engineer + senior-engineer + in-app checks + Preview/export compare + two profiles + DPI + old projects), `5298-prep-1.6.25.md`, `5299-R-release-1.6.25.md` (Kind: release, Version: 1.6.25; publishes automatically after the gate passes).
6. If the release is too big (> ~10 feature tasks or risky), say so in the report and propose a split (owner approved splitting; do not renumber published versions).
7. Write `planning/REPORT.md` listing every task file and which CSV rows each covers (100% of the 1.6.25 rows). Commit nothing (planning/ is gitignored).

DAW addendum (owner 03:40): the final coverage also checks every requirement line in docs/roadmap/DAW-TRACEABILITY-2026-11-04.md and addendum section 7.

Architecture addendum (owner-approved 2026-11-04 16:27; read planning/roadmap/ADDENDUM-ARCH-2026-11-04.txt and docs/spec/2026-11-04-timing-model.md / 2026-11-04-rendering-architecture.md once they exist): rerun the ARCH-3 benchmarks and parity suite on the same fixtures, compare with the 1.6.5 baseline, and write docs/benchmarks/compositor-decision-input.md (numbers, parity gaps, risks) as the input for the owner's shared-compositor decision. Do not implement the compositor.

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Capture & Crop addendum (owner 2026-11-04 16:57; read planning/roadmap/ADDENDUM-CAPTURE-2026-11-04.txt, or docs/roadmap/ once copied): add CC-10: the owner capture QA suite (10 acceptance tests in the addendum) plus capture performance and failure-case tests; report untested hardware/platforms as untested. Model routing: haiku by default; sonnet for native capture, capture IPC/permissions, protected-media handling and the release QA.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Hardware accessibility (owner 2026-11-04 17:33; planning/roadmap/ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt): hardware-matrix benchmarks on low/mid/high machines (startup, idle RAM/CPU, interaction latency, preview fps, export throughput, VRAM, image-edit latency, audio xruns, dropped live frames, thermal throttling, disk/cache, large Libraries); tested vs estimated clearly separated; performance regression thresholds where measurable.

Scalability/formats/AI (owner 2026-11-04 17:41; planning/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt): hardware matrix includes 4K/8K proxy editing, multichannel audio, many cameras/tracks; capacity estimates shown to users must be measured.

Architecture readiness (owner 2026-11-04 18:20; planning/roadmap/ARCHITECTURE-READINESS.md): update planning/roadmap/ARCHITECTURE-READINESS.md (copy in docs/spec) with measured results: max practical resolution per stage on each test machine, AI throughput per backend, interpolation quality samples.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Out-of-core readiness (owner 2026-11-04 18:28; planning/roadmap/ARCHITECTURE-READINESS.md "Update 18:40"): add tile-seam, colour (deltaE), HDR, alpha, bit-depth and AI/interpolation quality checks to the hardware matrix per the readiness document criteria; update the capability register TESTED column.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): complete i18n extraction of all remaining strings + pseudo-locale audit (PQ-3); novice first-hour journeys and help coverage audit for every visible feature (PQ-4); all-platform matrix for Windows, Linux and macOS builds (PQ-5; Linux/macOS ship from 1.6.8); crash/diagnostics and backup/restore regression in the hardware matrix (PQ-1/2).
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.8 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

New features (owner 2026-11-05 22:19; planning/roadmap/ADDENDUM-FEATURES-2026-11-05.txt): include NF-1..13 in the final coverage audit.
