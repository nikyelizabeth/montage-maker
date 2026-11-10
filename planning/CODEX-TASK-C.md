## STATE (updated 2026-11-10T12:04:00Z by cursor)
Last commit: 7f9d5f2a lane-c: PLAN-1.6.15-expand: finalize STATE/log shas (cursor)
Done: proposed-tasks/1.6.15 pack (29 tasks + INDEX + deferred); report PLAN-1.6.15-expand.md; shas recorded
Next action: none — task complete; manager places Start-NOW from 00-INDEX
Failing: none
Files in progress (uncommitted): none (Owns only; entry dirty shared noise not ours)

# Task
Status: done
Model: opus
Agents: cursor
Id: PLAN-1.6.15-expand
Release: 1.6.15 (planning only)
Requested: 2026-11-10 03:40 (manager)
Lane: C
Size: medium
Depends: planning/roadmap/RELEASE-MAP.md row 1.6.15; FOUNDATIONS-PLAN.md; OWNER-DECISIONS-2026-11-09-SPEED.md; proposed-tasks/1.6.12 + 1.6.13 (avoid duplicates)
Owns: planning/replan/proposed-tasks/1.6.15/ (new), planning/reports
Must-not-touch: planning/queue, planning/queue-b, product code
Tests: none (planning)
Output: c18e5c93 + cc823786 + 7f9d5f2a
# Goal
Expand version 1.6.15 into concrete, small, clearly-owned build task files (house format) in planning/replan/proposed-tasks/1.6.15/ with an 00-INDEX.md (lanes, dependencies, start-now flags). The manager places them. Original planning notes below (header fields renamed Original-*).

---
# Task

Original-Status: queued
Original-Model: haiku
Original-Id: PLAN-1.6.15

## Goal
BREADTH-FIRST ORDER OVERRIDE (owner 2026-11-06 03:35; planning/roadmap/RELEASE-MAP.md and planning/roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt): this file is now release **1.6.15 Shared effects and motion library** (source: 4100-PLAN-1.6.18.md). This override wins over any version number, file-number range or gate name further down. Version numbers inside notes below come from earlier maps: resolve them by milestone name through RELEASE-MAP.md.
File names: tasks 3905-3940 (steps of 1-5), review `3945-REVIEW-1.6.15.md`, gates `3947-QA-1.6.15.md`, `3948-prep-1.6.15.md`, `3949-R-release-1.6.15.md` (Kind: release, Version: 1.6.15). If this release must be split, the second part uses prefixes `3949za`, `3949zb` ... with gates `3949zw-REVIEW`, `3949zx-QA`, `3949zy-prep`, `3949zz-R-release`, and RELEASE-MAP.md is updated.

Write the queue task files for release **1.6.18 Shared effects and motion library** (planning only, no product code). Suite-first order (owner 2026-11-06, planning/roadmap/OWNER-REORDER-2026-11-06.txt - read it first). Scope: M1 M2 W1 MO-FX as VOR-backed presets usable in Video, Image and Live (Image Studio addendum). Sources: `docs/roadmap/feature-inventory.csv` rows for that scope (their 'New release' column is being updated to the new numbers; if it still shows an old number, use the old->new map in the reorder file); `docs/ROADMAP.md`; `docs/roadmap/DIRECTIVE-2026-11-04.txt` section D; `docs/roadmap/DECISIONS-2026-11-04.txt`; the addenda in planning/roadmap/ (old version numbers there map through the reorder file).

## How
1. Audit first: for each feature, grep the code and CHECKLIST for what already exists (several are partly built); tasks add only what is missing. This release builds on the finished earlier layers: reuse them, never build a second version.
2. OLD features (IDs like K1, E2, A3 ...): copy the original file from `planning/queue-hold/` VERBATIM into the new task (keep every acceptance line), adding only a header `Release: 1.6.18` and a `Preservation:` note. Split rows (E1, Q4) take their half and quote the full original.
3. NEW features: one task per 1-3 hours of work, each with a concrete goal, acceptance criteria, tests, in-app check, security notes from the CSV.
4. File names: 4-digit prefixes from 4110 to 4190 in steps of 5 or 10, ASCII, format like `planning/queue/2050-UI7b-inspector-migrate.md` (Status: queued, Model: sonnet, Id, Goal, Rules: preserve functions, reuse existing systems, tests, one commit, never touch master/tags/main checkout).
5. End with three gate files modelled on `planning/queue/` 1.6.2 ones (if gone, on `planning/backups/`): `4197-QA-1.6.18.md` (qa-engineer + senior-engineer + in-app checks + Preview/export compare + two profiles + DPI + old projects), `4198-prep-1.6.18.md`, `4199-R-release-1.6.18.md` (Kind: release, Version: 1.6.18; publishes automatically after the gate passes).
6. If the release is too big (> ~8 feature tasks or risky; owner 2026-11-06: smaller releases preferred so features come out sooner: split by user-visible slice, update planning/roadmap/RELEASE-MAP.md, and shift later unpublished PLAN versions consistently), say so in the report and propose a split (owner approved splitting; do not renumber published versions).
7. Write `planning/REPORT.md` listing every task file and which CSV rows each covers (100% of the scope). Commit nothing (planning/ is gitignored).

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): add one task for this release's onboarding steps + help pages (PQ-4) and one for i18n extraction of the areas this release touches (PQ-3); new formats follow PQ-2; new processes register with PQ-1. These do not count toward the split limit.
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.10 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

Carried from old PLAN-1.6.19 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Architecture addendum (owner-approved 2026-11-04 16:27; read planning/roadmap/ADDENDUM-ARCH-2026-11-04.txt and docs/spec/2026-11-04-timing-model.md / 2026-11-04-rendering-architecture.md once they exist): every new effect must work in both preview and FFmpeg export and gets a Preview/Export parity test (ARCH-3 suite). Do not start a GPU compositor.

Carried from old PLAN-1.6.19 (apply here; map old version numbers with planning/roadmap/OWNER-REORDER-2026-11-06.txt): Engine architecture (owner-approved 2026-11-04 17:31; planning/roadmap/ADDENDUM-ENGINE-ARCHITECTURE-2026-11-04.txt): the Effects Library is backed by the Visual Operation Registry: every effect/preset is a registry entry with capability levels (live-safe flag), usable later in Image and Live Studio. If the GPU compositor go/no-go said go and the owner approved adoption, write new effects once in shared shader source; otherwise keep preview + FFmpeg implementations with parity tests.

Demo project (owner 2026-11-06; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt PQ-7): add one task for this release's small licence-clean demo project showing what is new (Help > What's new).

Suite features (owner 2026-11-06 02:19; planning/roadmap/ADDENDUM-SUITE-FEATURES-2026-11-06.txt): also write tasks for SF-2 keyframe graph editor, SF-8 brand kit, SF-18 particles and 3D titles.

Release map (owner 2026-11-06 02:30): planning/roadmap/RELEASE-MAP.md is authoritative; resolve any version number in addenda or notes by milestone name through it. Small releases save usage this way: QA always reruns the full automated suites, but reviewer agents focus on this release's diff plus regression results.

Connected suite (owner 2026-11-06 02:36; planning/roadmap/ADDENDUM-CONNECTED-SUITE-2026-11-06.txt): also write tasks for CX-4 unified preset browser.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): the FIRST task of this release is a PQ-8 dependency refresh within current majors; the QA gate file must run `npm run audit:release` (PQ-8) and `npm run bench:budgets` (PQ-9) as blockers per the addendum.

Capture improvements (owner 2026-11-06 03:19; planning/roadmap/ADDENDUM-CAPTURE-PLUS-2026-11-06.txt): also write tasks for CP-1 auto-zoom tutorial recording (editable keyframes).

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt): QA gates run RH-1 restore + crash drills (long randomized run in stabilization releases); plugin/extension/browser-source work follows RH-2; anything cloud/web follows the RH-3 encryption model.

Suite principles (owner 2026-11-06 04:03; planning/roadmap/ADDENDUM-SUITE-PRINCIPLES-2026-11-06.txt): follow docs/spec/concept-model.md (SP-2): one effect stack, keyframe/automation and preset model shared by Video, Image, Live and Music; SP-3 freeze/unfreeze and recreate for rendered effects.

Target architecture (owner 2026-11-06 04:28; planning/roadmap/ARCHITECTURE-TARGET-2026-11-06.md): read it and planning/roadmap/ARCHITECTURE-PROGRAMME.md first. Label every architecture task with its status category; only APPROVED IMPLEMENTATION and EXPERIMENT work may be planned here; any PRODUCTION MIGRATION must sit behind its gate (GATE-DATA, GATE-MIGRATE, GATE-MEDIA, G-GPU). Keep existing systems working; safeguards S1-S3 apply.

Engineering scaffolding (owner 2026-11-06 04:31; planning/roadmap/ARCHITECTURE-TARGET-2026-11-06.md): every new visual operation gets EN-8 golden references and tolerance tests; respect EN-1 module boundaries.


MAINTAINABILITY NOTE (owner 2026-11-06 04:45; planning/roadmap/ADDENDUM-MAINTAINABILITY-2026-11-06.txt): when writing this release's tasks: (a) MT-1 include roughly one debt/cleanup task per 5-7 feature tasks taken from docs/DEBT.md (flexible; skip if the register has nothing relevant, say why); (b) MT-6 check the Electron/Node/JUCE/FFmpeg support status and plan a major-upgrade task if the current major is near end of support; (c) MT-3 any new temporary flag or legacy path gets an entry in docs/FLAGS.md with retirement criteria, and plan removal tasks for flags whose criteria are met (never remove a fallback still needed for project recovery); (d) MT-5 tasks stay bounded with explicit acceptance criteria.

UX NOTE (owner 2026-11-06 04:49; planning/roadmap/ADDENDUM-UX-SYSTEM-2026-11-06.txt): UI in this release follows docs/spec/ux-guidelines.md and the shared components/tokens (UX-2 once built); the QA gate runs the UX consistency checklist; any studio-specific variant needs a written reason.

QUALITY BENCHMARK NOTE (owner 2026-11-06 04:51; planning/roadmap/ADDENDUM-QUALITY-BENCHMARKS-2026-11-06.txt): use the latest real-world benchmark gaps for this release's area as evidence when choosing tasks; QA fails on a benchmark regression vs the previous run of the same studio.

CREATOR JOURNEY NOTE (owner 2026-11-06 04:53; planning/roadmap/ADDENDUM-CREATOR-JOURNEYS-2026-11-06.txt): prefer tasks that complete or smooth journey stages; every new feature names the journey stage it serves; QA runs `npm run journeys` and blocks on a regression of a previously passing stage; any stage this release makes possible must pass.

ENGINE GAPS NOTE (owner 2026-11-06 05:03): read docs/benchmarks/text-decision.md and the G-TEXT gate first; titles, captions and text animation use TextSpec; without a decision, plan on the current Chromium text path.

HELP AND CODECS NOTE (owner 2026-11-06 05:08; planning/roadmap/ADDENDUM-HELP-AND-CODECS-2026-11-06.txt): every user-visible feature task includes its help page in docs/help (HD-1) and every newly possible journey stage gets its tutorial (HD-2); QA checks docs/help/COVERAGE.md. Any new codec, encoder or FFmpeg build change updates docs/CODEC-LICENSING.md and notices (CL-5).


## Reconciliation inventory carry-forward (2026-11-06, RH-4)

This is an acceptance-preservation index, not implementation evidence. Audit the current code before generating tasks; preserve every criterion, dependency and security rule in each referenced inventory row and original source. Split safely if scope exceeds the normal release size; do not drop criteria. This current milestone assignment overrides stale numeric references in older addenda.

- CX-4 â€” ADDENDUM-CONNECTED-SUITE-2026-11-06.txt; Unified preset browser (Shared effects release): one browser for presets of every studio (effects, mixer/vocal chains, brushes, titles, colour/LUTs, templates) with tags, favourites, search and preview; later studios register their preset types. Security/privacy: Protected indexes/presets/calendars/settings encrypted; OS keyring tokens; official API terms; explicit uploads; stock licences kept.
- SF-2 â€” ADDENDUM-SUITE-FEATURES-2026-11-06.txt; Keyframe graph editor: per-property value/speed curves with Bezier handles, easing presets, multi-select, shared by Video, Image (animated graphics) and Live. Security/privacy: Local-first; protected encrypted; per-use cloud consent; preview and undo; licences checked.
- SF-8 â€” ADDENDUM-SUITE-FEATURES-2026-11-06.txt; Brand kit: saved logos, fonts (licence noted), colours, intros/outros, lower thirds and watermark; one click applies across studios; stored per profile, exportable. Security/privacy: Local-first; protected encrypted; per-use cloud consent; preview and undo; licences checked.
- SF-18 â€” ADDENDUM-SUITE-FEATURES-2026-11-06.txt; Particles and simple 3D titles: particle presets (snow, sparks, confetti, dust, rain) and extruded/bevelled 3D text with lights, GPU where available with CPU/offline fallback. Security/privacy: Local-first; protected encrypted; per-use cloud consent; preview and undo; licences checked.
- M1 â€” queue-hold/0590-9b01-M1-text-animation-presets.md (old 1.6.3); As M1 file Security/privacy: none new.
- M2 â€” queue-hold/0600-9b02-M2-panel-animations.md (old 1.6.3); As M2 file Security/privacy: none new.
- W1 â€” queue-hold/1020-9h01-W1-style-presets.md (old 1.6.36); As W1 file Security/privacy: Preset import is untrusted input.
- MO-FX â€” NEW roadmap D9 Effects Library; Searchable categorised browser with previews/favourites; drag to clip/scene/panel/background; reuses existing pipelines Security/privacy: none.
- ARCH-7 â€” ADDENDUM-ARCH req 7 (keep FFmpeg video pipeline operational; no GPU compositor yet); FFmpeg export unchanged; no compositor replacement without owner decision Security/privacy: none new.
- CP-1 â€” ADDENDUM-CAPTURE-PLUS-2026-11-06.txt; Auto-zoom tutorial recording: records click/keystroke/cursor metadata with the capture; generates editable zoom/pan keyframes toward activity with smooth cursor motion and easing (graph editor), adjustable intensity, per-segment off switch; Preview/Export parity. Security/privacy: Explicit action and OS permission; indicator and immediate Stop; no DRM bypass; protected captures and rolling buffers encrypted; platform limits labelled.


## Approved source acceptance incorporation (RH-4, 2026-11-06)

Before generating tasks, read every source below in planning/roadmap in full. Every applicable requirement line is acceptance, not optional background. The source-line ledger in planning/reports/RECONCILIATION-2026-11-06.md records the complete text and routing. Select feature scope by this PLAN current milestone and inventory release cells; preserve cross-cutting safety/quality requirements in every generated task/gate. Earlier numerical assignments and source release ranges are historical; current RELEASE-MAP milestone names and explicit gates win. Explicitly future/deferred features remain unscheduled; a reference here never approves their implementation. No licence purchase, security exception or production migration is implied.

- ADDENDUM-ARCH-2026-11-04.txt
- ADDENDUM-CAPTURE-PLUS-2026-11-06.txt
- ADDENDUM-CONNECTED-SUITE-2026-11-06.txt
- ADDENDUM-CREATOR-JOURNEYS-2026-11-06.txt
- ADDENDUM-ENGINE-GAPS-2026-11-06.txt
- ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt
- ADDENDUM-HELP-AND-CODECS-2026-11-06.txt
- ADDENDUM-MAINTAINABILITY-2026-11-06.txt
- ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt
- ADDENDUM-QUALITY-BENCHMARKS-2026-11-06.txt
- ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt
- ADDENDUM-REVIEW-HARDENING-2026-11-06.txt
- ADDENDUM-SUITE-PRINCIPLES-2026-11-06.txt
- ADDENDUM-UX-SYSTEM-2026-11-06.txt
- ADDENDUM-WORKSPACES-2026-11-04.txt
- DECISIONS-2026-11-04.txt
- DIRECTIVE-2026-11-04.txt
- OWNER-BREADTH-FIRST-2026-11-06.txt
- OWNER-RELEASE-CADENCE-2026-11-05.txt
- OWNER-REORDER-2026-11-06.txt


## Architecture programme dependency estimate (2026-11-06)

Read planning/roadmap/ARCHITECTURE-PROGRAMME.md. Include applicable bounded items: E06, I04, T03. Estimates are not approval. Any production replacement/adoption checks recorded owner approval for G-DATA/G-MIGRATE/G-MEDIA/G-GPU as applicable before mutation; absent approval keeps existing implementation and continues independent work. Existing capture/text/document gates also apply. Never disrupt1.6.7..1.6.12 or auto-approve a gate.
