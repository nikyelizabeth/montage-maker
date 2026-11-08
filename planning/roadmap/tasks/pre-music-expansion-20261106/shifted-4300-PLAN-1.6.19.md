# Task

Status: queued
Model: sonnet
Id: PLAN-1.6.19

## Goal
Write the queue task files for release **1.6.19 Stabilization** (planning only, no product code). Suite-first order (owner 2026-11-06, planning/roadmap/OWNER-REORDER-2026-11-06.txt). NO new features. This release hardens the shared foundations (1.6.5-1.6.18: music studio, combined projects, documents, AI foundation, capture engine, colour, effects, compositing) before Layer 3 builds on them.

## How
1. Collect inputs: every QA report and REPORT.md of 1.6.6-1.6.18 (partials, carry-overs, "unverified" items, known limitations), CODEX-LOG.md, crash/diagnostics reports and issues the owner or testers reported (planning/feedback/ if present; GitHub issues if reachable), performance numbers vs the hardware matrix, flaky tests, TODO/FIXME added since 1.6.5, docs gaps.
2. Write one task per fix or hardening item (1-3 hours each): bugs first (data loss/security/recording first), then performance regressions, then flaky/missing tests, then UX papercuts on existing features, then docs/help. Each with acceptance criteria and tests. Unfinished-but-hidden features may be completed here only if small and already designed; otherwise leave them for their release.
3. File names 4310-4390; gates `4397-QA-1.6.19.md` (full regression across all studios, old-project migration, two profiles incl. protected, all three platforms), `4398-prep-1.6.19.md`, `4399-R-release-1.6.19.md` (Kind: release, Version: 1.6.19).
4. If fewer than 3 meaningful items exist, plan a short release anyway (tests + docs) rather than inventing features.
5. Write planning/REPORT.md. Commit nothing (planning/ is gitignored).

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Release map (owner 2026-11-06 02:30): planning/roadmap/RELEASE-MAP.md is authoritative; resolve any version number in addenda or notes by milestone name through it. Small releases save usage this way: QA always reruns the full automated suites, but reviewer agents focus on this release's diff plus regression results.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.
