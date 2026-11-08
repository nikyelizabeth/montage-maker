# Task

Status: queued
Model: haiku
Id: PLAN-1.8.8

## Goal
BREADTH-FIRST ORDER OVERRIDE (owner 2026-11-06 03:35; planning/roadmap/RELEASE-MAP.md and planning/roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt): this file is now release **1.8.8 Advanced AI** (source: 4700-PLAN-1.6.25.md). This override wins over any version number, file-number range or gate name further down. Version numbers inside notes below come from earlier maps: resolve them by milestone name through RELEASE-MAP.md.
File names: tasks 5105-5140 (steps of 1-5), review `5145-REVIEW-1.8.6.md`, gates `5147-QA-1.8.6.md`, `5148-prep-1.8.6.md`, `5149-R-release-1.8.6.md` (Kind: release, Version: 1.8.8). If this release must be split, the second part uses prefixes `5149za`, `5149zb` ... with gates `5149zw-REVIEW`, `5149zx-QA`, `5149zy-prep`, `5149zz-R-release`, and RELEASE-MAP.md is updated.

Write the queue task files for release **1.6.25 Advanced AI** (planning only, no product code). Suite-first order (owner 2026-11-06, planning/roadmap/OWNER-REORDER-2026-11-06.txt - read it first). Scope: AE-7..12 (interpolation, restoration/deflicker, smart reframe, background removal/masks, voice isolation/stems/dereverb), AI project actions (Scale addendum old "1.6.13"), AI routing per task/provider (old "1.6.16 AI routing"). Sources: `docs/roadmap/feature-inventory.csv` rows for that scope (their 'New release' column is being updated to the new numbers; if it still shows an old number, use the old->new map in the reorder file); `docs/ROADMAP.md`; `docs/roadmap/DIRECTIVE-2026-11-04.txt` section D; `docs/roadmap/DECISIONS-2026-11-04.txt`; the addenda in planning/roadmap/ (old version numbers there map through the reorder file).
Ignore any old instruction about local AI runtimes (done in 1.6.15) or making this a timeline half.

## How
1. Audit first: for each feature, grep the code and CHECKLIST for what already exists (several are partly built); tasks add only what is missing. This release builds on the finished earlier layers: reuse them, never build a second version.
2. OLD features (IDs like K1, E2, A3 ...): copy the original file from `planning/queue-hold/` VERBATIM into the new task (keep every acceptance line), adding only a header `Release: 1.6.25` and a `Preservation:` note. Split rows (E1, Q4) take their half and quote the full original.
3. NEW features: one task per 1-3 hours of work, each with a concrete goal, acceptance criteria, tests, in-app check, security notes from the CSV.
4. File names: 4-digit prefixes from 4710 to 4790 in steps of 5 or 10, ASCII, format like `planning/queue/2050-UI7b-inspector-migrate.md` (Status: queued, Model: sonnet, Id, Goal, Rules: preserve functions, reuse existing systems, tests, one commit, never touch master/tags/main checkout).
5. End with three gate files modelled on `planning/queue/` 1.6.2 ones (if gone, on `planning/backups/`): `4797-QA-1.6.25.md` (qa-engineer + senior-engineer + in-app checks + Preview/export compare + two profiles + DPI + old projects), `4798-prep-1.6.25.md`, `4799-R-release-1.6.25.md` (Kind: release, Version: 1.6.25; publishes automatically after the gate passes).
6. If the release is too big (> ~8 feature tasks or risky; owner 2026-11-06: smaller releases preferred so features come out sooner: split by user-visible slice, update planning/roadmap/RELEASE-MAP.md, and shift later unpublished PLAN versions consistently), say so in the report and propose a split (owner approved splitting; do not renumber published versions).
7. Write `planning/REPORT.md` listing every task file and which CSV rows each covers (100% of the scope). Commit nothing (planning/ is gitignored).

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Carried from old PLAN-1.6.13 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Scalability/formats/AI (owner 2026-11-04 17:41; planning/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt): AI that works on projects: action plans executed only through validated Mirage operations (existing assistant operation schema), preview/diff, approval for destructive or publishing actions, one undo transaction per applied plan, audit history, capability-based permissions per workspace, prompt-injection defences (documents, web pages, media are data), protected content never sent to a cloud provider without explicit per-use consent.

Carried from old PLAN-1.6.13 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Architecture readiness (owner 2026-11-04 18:20; planning/roadmap/ARCHITECTURE-READINESS.md): frame interpolation and AI upscaling per the readiness document: derived clips with generated frames flagged, originals preserved, timebase-accurate timestamps incl. VFR, scene-cut detection, artifact controls, generated-frame preview, audio sync; multistage tiled super-resolution with seam blending and temporal consistency; optical-flow CPU fallback; no game frame-generation APIs.

Carried from old PLAN-1.6.16 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Scalability/formats/AI (owner 2026-11-04 17:41; planning/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt): AI routing: per-task provider/model choice (fast/cheap vs capable, local for private work); optional multi-model review off by default, with the cost shown before it runs.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Suite features (owner 2026-11-06 02:19; planning/roadmap/ADDENDUM-SUITE-FEATURES-2026-11-06.txt): also write tasks for SF-10 morph cut and SF-17 AI dubbing (speaker consent required).

Release map (owner 2026-11-06 02:30): planning/roadmap/RELEASE-MAP.md is authoritative; resolve any version number in addenda or notes by milestone name through it. Small releases save usage this way: QA always reruns the full automated suites, but reviewer agents focus on this release's diff plus regression results.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.

Music improvements (owner 2026-11-06 03:25; planning/roadmap/ADDENDUM-MUSIC-PLUS-2026-11-06.txt): also write tasks for MS-4 AI songwriting helpers (editable MIDI only) and MS-10 practice/transcribe mode.

Suite-wide (owner 2026-11-06 03:38; planning/roadmap/ADDENDUM-SUITE-WIDE-2026-11-06.txt): also write tasks for SW-9 natural-language quick actions.

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt): QA gates run RH-1 restore + crash drills (long randomized run in stabilization releases); plugin/extension/browser-source work follows RH-2; anything cloud/web follows the RH-3 encryption model.
