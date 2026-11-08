# Task

Status: queued
Model: haiku
Id: PLAN-1.6.14

## Goal
Write the queue task files for release **1.6.14 AI foundation** (planning only, no product code). Suite-first order (owner 2026-11-06, planning/roadmap/OWNER-REORDER-2026-11-06.txt - read it first). Scope: AI providers registry and BYOK (Scale/Formats/AI addendum old "1.6.12 AI providers foundation"), model manager and on-demand downloads (Hardware addendum), AE-1..6 AI Enhance foundation upscaling, shared media-analysis cache, NF-3 scene/shot detection, LA-1..3 local AI runtimes (Ollama, LM Studio) through the existing L1 runtime + L7 OpenAI-compatible adapter with SSRF-safe loopback policy. Sources: `docs/roadmap/feature-inventory.csv` rows for that scope (their 'New release' column is being updated to the new numbers; if it still shows an old number, use the old->new map in the reorder file); `docs/ROADMAP.md`; `docs/roadmap/DIRECTIVE-2026-11-04.txt` section D; `docs/roadmap/DECISIONS-2026-11-04.txt`; the addenda in planning/roadmap/ (old version numbers there map through the reorder file).
Do NOT plan AI routing here (it is 1.6.24) and ignore any old instruction to turn old 1.6.16 into a timeline half.

## How
1. Audit first: for each feature, grep the code and CHECKLIST for what already exists (several are partly built); tasks add only what is missing. This release builds on the finished earlier layers: reuse them, never build a second version.
2. OLD features (IDs like K1, E2, A3 ...): copy the original file from `planning/queue-hold/` VERBATIM into the new task (keep every acceptance line), adding only a header `Release: 1.6.14` and a `Preservation:` note. Split rows (E1, Q4) take their half and quote the full original.
3. NEW features: one task per 1-3 hours of work, each with a concrete goal, acceptance criteria, tests, in-app check, security notes from the CSV.
4. File names: 4-digit prefixes from 3810 to 3890 in steps of 5 or 10, ASCII, format like `planning/queue/2050-UI7b-inspector-migrate.md` (Status: queued, Model: sonnet, Id, Goal, Rules: preserve functions, reuse existing systems, tests, one commit, never touch master/tags/main checkout).
5. End with three gate files modelled on `planning/queue/` 1.6.2 ones (if gone, on `planning/backups/`): `3897-QA-1.6.14.md` (qa-engineer + senior-engineer + in-app checks + Preview/export compare + two profiles + DPI + old projects), `3898-prep-1.6.14.md`, `3899-R-release-1.6.14.md` (Kind: release, Version: 1.6.14; publishes automatically after the gate passes).
6. If the release is too big (> ~8 feature tasks or risky; owner 2026-11-06: smaller releases preferred so features come out sooner: split by user-visible slice, update planning/roadmap/RELEASE-MAP.md, and shift later unpublished PLAN versions consistently), say so in the report and propose a split (owner approved splitting; do not renumber published versions).
7. Write `planning/REPORT.md` listing every task file and which CSV rows each covers (100% of the scope). Commit nothing (planning/ is gitignored).

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Carried from old PLAN-1.6.12 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Hardware accessibility (owner 2026-11-04 17:33; planning/roadmap/ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt): AI models are on-demand downloads with size shown, nothing at install; CPU fallback or a clear "needs GPU" notice with an alternative.

Carried from old PLAN-1.6.12 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Scalability/formats/AI (owner 2026-11-04 17:41; planning/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt): AI provider foundation: provider registry with adapters (OpenAI-format, Anthropic-format, Gemini, local runtimes, custom endpoints), capability discovery per model, several providers at once, BYOK keys only in OS credential storage (extend the existing sealed-key cloud assistant), connection test, model lists fetched not hard-coded, usage/cost estimates, spending limits, per-provider privacy disclosure, local-only mode; DeepSeek through its OpenAI- or Anthropic-format endpoints with its own data-handling notice.

Carried from old PLAN-1.6.12 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Architecture readiness (owner 2026-11-04 18:20; planning/roadmap/ARCHITECTURE-READINESS.md): AI processing interface per planning/roadmap/ARCHITECTURE-READINESS.md: ONNX Runtime with Windows ML/vendor execution providers where available, DirectML fallback, CPU always, optional ncnn-Vulkan; model manifests with verified licence/redistribution, tile/overlap/precision/VRAM data; tiled, resumable, VRAM-aware jobs; outputs labelled AI-enhanced, as derived assets.

Carried from old PLAN-1.6.12 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Out-of-core readiness (owner 2026-11-04 18:28; planning/roadmap/ARCHITECTURE-READINESS.md "Update 18:40"): backend auto-selection by a short cached calibration run per model/backend with user override; model licence review status shown (code and weights separately); unreviewed models are not bundled.

Carried from old PLAN-1.6.12 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): New features (owner 2026-11-05 22:19; planning/roadmap/ADDENDUM-FEATURES-2026-11-05.txt): write tasks for NF-3 scene and shot detection, and create the shared media-analysis cache if it does not exist.
Music extras (owner 2026-11-06 02:12; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt): also write tasks for MU-8 audio-to-MIDI and MU-5 drum replacement/triggering on the shared analysis cache.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Suite features (owner 2026-11-06 02:19; planning/roadmap/ADDENDUM-SUITE-FEATURES-2026-11-06.txt): also write tasks for SF-4 smart media search.

Release map (owner 2026-11-06 02:30): planning/roadmap/RELEASE-MAP.md is authoritative; resolve any version number in addenda or notes by milestone name through it. Small releases save usage this way: QA always reruns the full automated suites, but reviewer agents focus on this release's diff plus regression results.

Documents/Image (owner 2026-11-06 02:29; planning/roadmap/ADDENDUM-DOCS-IMAGE-2026-11-06.txt): also write tasks for DC-5 creator AI helpers and DC-11 local dictation.

Connected suite (owner 2026-11-06 02:36; planning/roadmap/ADDENDUM-CONNECTED-SUITE-2026-11-06.txt): also write tasks for CX-1 search everything, CX-8 performance modes and ST-12 read-aloud.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.

Documents improvements (owner 2026-11-06 03:23; planning/roadmap/ADDENDUM-DOCS-PLUS-2026-11-06.txt): also write tasks for DO-6 table read, DO-7 grammar/style checker, DO-11 document translation.
