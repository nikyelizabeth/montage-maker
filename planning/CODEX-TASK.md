## STATE (updated 2026-11-09 by claude)
Last commit: 4cc14b8e 1.6.9 i18n: PQ-3 foundation: ADR, shared i18n layer, lint:i18n, tests 6/6 (Claude)
Done: PQ-3 foundation checkpoints (ADR, src/shared/i18n.ts + catalogue, test/i18n.test.ts, lint:i18n, docs:map, CHECKLIST); report planning/reports/PQ-3.md; follow-up 3455b-PQ-3b queued
Next action: none in PQ-3; the remaining in-app pseudo-locale check and first-screen extraction run as 3455b-PQ-3b
Failing: npm test 1 pre-existing: test/ui/qaUi.test.ts:94 "src/renderer/src/components/music/RenderMixDialog.tsx: 6 raw controls, allowed 4" (not touched here)
Files in progress (uncommitted): none

# Task

Status: done
Result: partial (follow-up 3455b-PQ-3b)
Model: haiku
Id: PQ-3
Release: 1.6.9 DAW MIDI and instruments

## Goal
i18n foundation and touched-area extraction. Small compatible i18n ADR, main/renderer English catalogue, ICU plurals/placeholders, locale number/date/duration/size, changed-file new-string check, pseudo-locale, logical CSS. Extract all1.6.7 touched areas progressively in each task.

Dependencies: existing themes/header. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.9, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
PQ-3 LOCALIZATION READINESS (foundation 1.6.9, progressive every release, complete 1.6.27)
- Add one i18n layer for the renderer and main-process user messages (pick a small, licence-compatible library or a minimal in-house one; record the choice in an ADR). English catalogue is the source.
- ICU-style plurals/placeholders, locale-aware number/date/duration/file-size formatting, no string concatenation for sentences.
- Lint/check that fails on NEW hard-coded user-facing strings in changed files; existing strings are extracted progressively: each release's PLAN adds a task to extract the strings of the areas that release touches.
- Pseudo-locale (longer text + accented characters) build for layout testing; UI must not clip or overlap in pseudo-locale (in-app check).
- Layout ready for right-to-left later (logical CSS properties in new code); no translations are produced or bought now. 1.6.27 completes extraction of all remaining strings. Translation services are listed for the owner in 1.9, never bought.


This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
plural/format fixtures; new-string check; pseudo-locale1280x800/4K no overlap. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.
