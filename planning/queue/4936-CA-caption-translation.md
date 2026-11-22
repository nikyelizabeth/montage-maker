# Task

Status: queued
Id: 4936-CA-caption-translation
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ translation adapter interface, src/main/ provider call (existing consent and provider path), src/renderer/ side-by-side review (existing components), test/ translation tests (new test/captionTranslation.test.ts), docs/help/ (captions page), docs/DEPENDENCIES.md, docs/SECURITY.md, docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/captionTranslation.test.ts; full npm test and npm run build before the last commit
Depends: 4926-CA-T2-subtitle-io, 4925-CA-K9-timed-track
Output: validated commit SHA(s), actual test output, report planning/reports/4936-CA-caption-translation.md
Coverage: SF-5 (inventory row, caption/subtitle translation)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492015-CA-caption-translation.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Reuse chosen provider/local translation adapter with explicit per-use consent, side-by-side review, separate per-language tracks and SRT/VTT export. No implicit protected cloud fallback.

## Numbered checkpoints
1. Audit: read the existing provider and consent paths; choose local translation only after a licence review; cloud providers only with a user key and per-use consent. Done when the adapter set and consent rules are in the report.
2. Implement: per-language tracks, side-by-side review, SRT/VTT export. Done when fixtures cover consent refused (no call made), protected source refused for any cloud provider, and per-language tracks kept separate.
3. Verify, document, commit: typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 captions: 4936-CA-caption-translation ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
