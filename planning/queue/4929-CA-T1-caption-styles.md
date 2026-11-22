# Task

Status: queued
Id: 4929-CA-T1-caption-styles
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ (TextSpec and shared styles/motion), src/renderer/src/preview (caption drawing), src/main/render.ts and FFmpeg graph helpers (caption burn-in path), src/shared/oplayer (style operations), matching test/, docs/help/, docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/text.test.ts plus new caption-style fixture tests (exact list in checkpoint 1); full npm test twice (report flaky) and npm run build before the last commit
Depends: 4925-CA-K9-timed-track, 4928-CA-font-download-export
Output: validated commit SHA(s), actual test output, report planning/reports/4929-CA-T1-caption-styles.md
Coverage: T1 (inventory row T1; old 1.6.34 task; model kept at sonnet from the old task)
Preservation: T1 acceptance in planning/queue-hold/0880-9f01-T1-caption-styles.md (embedded verbatim in the draft) is binding: word highlight, bounce/pop, karaoke fill, background box, position presets, social presets, per-word timing; commit `Captions: styles and word highlight`; release note goes to planning/queue/4956-prep-1.8.3.md.
Source (binding, read first): planning/roadmap/drafts/1.8.3/492008-CA-T1-caption-styles.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Reuse TextSpec, shared styles/motion: current-word colour, bounce/pop, karaoke fill, background box, position and social presets with per-word timing.

## Numbered checkpoints
1. Audit: read TextSpec, shared styles/motion and the existing caption drawing in Preview and export; narrow Owns. Done when the reused pieces and the missing styles are listed.
2. Implement each style as an operation-layer property with safe defaults for old projects; drawn identically in Preview and export. Done when an old project fixture opens and renders unchanged and each style has a fixture test.
3. Verify, document, commit: Preview frame compared with the same frame of a real export (pixel difference reported); in-app check with screenshots planning/app/shots/4929-*.png; typecheck, targeted tests, full suite twice and build before the last commit; commit `1.8.3 captions: 4929-CA-T1-caption-styles ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
