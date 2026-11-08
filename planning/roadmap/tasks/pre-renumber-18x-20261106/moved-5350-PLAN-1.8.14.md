# Task

Status: queued
Model: haiku
Id: PLAN-1.8.14

## Goal
BREADTH-FIRST ORDER OVERRIDE (owner 2026-11-06 03:35; planning/roadmap/RELEASE-MAP.md and planning/roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt): this file is now release **1.8.14 Capture depth** (source: 3900-PLAN-1.6.16.md). This override wins over any version number, file-number range or gate name further down. Version numbers inside notes below come from earlier maps: resolve them by milestone name through RELEASE-MAP.md.
File names: tasks 5355-5390 (steps of 1-5), review `5395-REVIEW-1.8.11.md`, gates `5397-QA-1.8.11.md`, `5398-prep-1.8.11.md`, `5399-R-release-1.8.11.md` (Kind: release, Version: 1.8.14). If this release must be split, the second part uses prefixes `5399za`, `5399zb` ... with gates `5399zw-REVIEW`, `5399zx-QA`, `5399zy-prep`, `5399zz-R-release`, and RELEASE-MAP.md is updated.

DEPTH SCOPE ONLY: everything in the capture notes below that "Capture engine core" (1.6.17) did not deliver: CP-4 scrolling capture, CP-5 quick GIF/clip, CP-6 capture history, CP-8 live mic cleanup, CP-10 delayed/interval/time-lapse, CP-11 gameplay mode, CP-13 colour picker/ruler, ST-9 annotation, ST-10 OCR, CC-7..9 browser capture/timeline frames/extended formats, and the gap-closer G9-CAP-2 HDR-aware capture. Check what core shipped first.

Write the queue task files for release **1.6.16 Capture engine** (planning only, no product code). Suite-first order (owner 2026-11-06, planning/roadmap/OWNER-REORDER-2026-11-06.txt - read it first). Scope: LC-1..6 live capture, the Capture & Crop addendum items assigned to old 1.6.11, MP-4 parts for capture, and the Live Studio prerequisites (capture-source model, recorder/segment/crash-recovery pipeline, recording indicator, protected-content guard designed for reuse by Live Studio 1.7). Sources: `docs/roadmap/feature-inventory.csv` rows for that scope (their 'New release' column is being updated to the new numbers; if it still shows an old number, use the old->new map in the reorder file); `docs/ROADMAP.md`; `docs/roadmap/DIRECTIVE-2026-11-04.txt` section D; `docs/roadmap/DECISIONS-2026-11-04.txt`; the addenda in planning/roadmap/ (old version numbers there map through the reorder file).

## How
1. Audit first: for each feature, grep the code and CHECKLIST for what already exists (several are partly built); tasks add only what is missing. This release builds on the finished earlier layers: reuse them, never build a second version.
2. OLD features (IDs like K1, E2, A3 ...): copy the original file from `planning/queue-hold/` VERBATIM into the new task (keep every acceptance line), adding only a header `Release: 1.6.16` and a `Preservation:` note. Split rows (E1, Q4) take their half and quote the full original.
3. NEW features: one task per 1-3 hours of work, each with a concrete goal, acceptance criteria, tests, in-app check, security notes from the CSV.
4. File names: 4-digit prefixes from 3910 to 3990 in steps of 5 or 10, ASCII, format like `planning/queue/2050-UI7b-inspector-migrate.md` (Status: queued, Model: sonnet, Id, Goal, Rules: preserve functions, reuse existing systems, tests, one commit, never touch master/tags/main checkout).
5. End with three gate files modelled on `planning/queue/` 1.6.2 ones (if gone, on `planning/backups/`): `3997-QA-1.6.16.md` (qa-engineer + senior-engineer + in-app checks + Preview/export compare + two profiles + DPI + old projects), `3998-prep-1.6.16.md`, `3999-R-release-1.6.16.md` (Kind: release, Version: 1.6.16; publishes automatically after the gate passes).
6. If the release is too big (> ~8 feature tasks or risky; owner 2026-11-06: smaller releases preferred so features come out sooner: split by user-visible slice, update planning/roadmap/RELEASE-MAP.md, and shift later unpublished PLAN versions consistently), say so in the report and propose a split (owner approved splitting; do not renumber published versions).
7. Write `planning/REPORT.md` listing every task file and which CSV rows each covers (100% of the scope). Commit nothing (planning/ is gitignored).

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Carried from old PLAN-1.6.11 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Capture & Crop addendum (owner 2026-11-04 16:57; read planning/roadmap/ADDENDUM-CAPTURE-2026-11-04.txt, or docs/roadmap/ once copied): this release now also carries CC-1..CC-6 (capture ADR first, shared Crop editor, decoder-accurate frame extraction, screenshots, region recording merged with LC-1..3, privacy/security). Merge with the LC-1..6 tasks rather than duplicating; if the total is clearly too large for one well-tested release, split it per docs/ROADMAP.md "How releases are split" and record the split. Model routing: haiku by default; sonnet for native capture, capture IPC/permissions, protected-media handling and the release QA.

Carried from old PLAN-1.6.11 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Live Studio prerequisite (owner-approved 2026-11-04 17:11; planning/roadmap/ADDENDUM-LIVE-STUDIO-2026-11-04.txt): design the CC-1 capture ADR and the LC/CC recorder so Live Studio (1.7.x) can reuse them without rework: a general capture-source model (camera/display/window/browser/network source, properties, discovery, disconnect handling), the recorder with segmenting and crash recovery, the unmistakable recording indicator and Stop, and the protected-content guard (Mirage windows showing protected media are content-protected; protected Library items never become capture/broadcast sources without explicit per-session confirmation; profile lock cuts protected sources). Do not build Live Studio scenes, streaming or a live compositor in 1.6.11.

Carried from old PLAN-1.6.11 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Engine architecture (owner-approved 2026-11-04 17:31; planning/roadmap/ADDENDUM-ENGINE-ARCHITECTURE-2026-11-04.txt): the CC-2 crop editor uses the Visual Operation Registry (SA1) transform/crop operations and the document/link model (SA4) for captured assets.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Release map (owner 2026-11-06 02:30): planning/roadmap/RELEASE-MAP.md is authoritative; resolve any version number in addenda or notes by milestone name through it. Small releases save usage this way: QA always reruns the full automated suites, but reviewer agents focus on this release's diff plus regression results.

Connected suite (owner 2026-11-06 02:36; planning/roadmap/ADDENDUM-CONNECTED-SUITE-2026-11-06.txt): also write tasks for ST-9 screenshot annotation and ST-10 local OCR.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.

Capture improvements (owner 2026-11-06 03:19; planning/roadmap/ADDENDUM-CAPTURE-PLUS-2026-11-06.txt): also write tasks for CP-2 separate audio tracks, CP-3 markers + save last N seconds, CP-4 scrolling capture, CP-5 quick GIF/clip, CP-6 capture history, CP-8 live mic cleanup, CP-9 capture profiles, CP-10 delayed/interval/time-lapse, CP-11 gameplay mode (no injection), CP-13 colour picker + ruler; this release will exceed the size target: split it by user-visible slice as the template says.

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt): QA gates run RH-1 restore + crash drills (long randomized run in stabilization releases); plugin/extension/browser-source work follows RH-2; anything cloud/web follows the RH-3 encryption model.
