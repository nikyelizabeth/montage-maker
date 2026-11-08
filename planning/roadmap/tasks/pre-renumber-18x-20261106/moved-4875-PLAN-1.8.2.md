# Task

Status: queued
Model: sonnet
Id: PLAN-1.8.2

## Goal
BREADTH-FIRST ORDER OVERRIDE (owner 2026-11-06 04:06; planning/roadmap/RELEASE-MAP.md and planning/roadmap/ADDENDUM-PRO-WORKFLOW-2026-11-06.txt): this file is release **1.8.2 Pro ingest and interchange**. File names: tasks 4876-4892 (steps of 1-5), review `4893-REVIEW-1.8.2.md`, gates `4894-QA-1.8.2.md`, `4895-prep-1.8.2.md`, `4896-R-release-1.8.2.md` (Kind: release, Version: 1.8.2). If this release must be split, the second part uses prefixes `4896za`, `4896zb` ... with gates `4896zw-REVIEW`, `4896zx-QA`, `4896zy-prep`, `4896zz-R-release`, and RELEASE-MAP.md is updated.

Write the queue task files for this release (planning only, no product code). Scope: PW-1 professional project interchange (OpenTimelineIO, FCPXML, CMX3600 EDL, AAF where a licence-clean library allows; Premiere/Resolve round-trip fixtures; interchange reports) and PW-4 professional camera and recorder ingest (checksum-verified offload, organisation, metadata, timecode and waveform sync, external recorder matching, auto proxies, ingest report). Builds on the pro timeline + multicam (1.8.0-1.8.1) and SP-1 metadata retention.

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

Hygiene/demo (owner 2026-11-06): PQ-8 dependency refresh first, audit:release + bench:budgets + RH-1 restore and crash drills in QA, PQ-7 demo project, PQ-3/PQ-4 help + i18n tasks, all three platforms.

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt): QA gates run RH-1 restore + crash drills (long randomized run in stabilization releases); plugin/extension/browser-source work follows RH-2; anything cloud/web follows the RH-3 encryption model.
