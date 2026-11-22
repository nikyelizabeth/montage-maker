# Task

Status: queued
Id: 4924-CA-K9-runtime
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist to be narrowed at checkpoint 1 from the draft's broad set: src/shared/ (mediaIndex.ts Transcriber hook), src/main/ (model/runtime download job), src/preload/, src/renderer/ (captions settings only), matching test/, docs/help/, docs/spec/, docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md, docs/DEPENDENCIES.md, docs/FLAGS.md, docs/DEBT.md, planning/roadmap/DEFERRED-FEATURES.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/mediaIndex.test.ts plus new K9 runtime fixture tests (exact list in checkpoint 1); full npm test twice (report flaky) and npm run build before the last commit
Depends: 4923-CA-contract-audit
Output: validated commit SHA(s), actual test output, report planning/reports/4924-CA-K9-runtime.md
Coverage: K9 (inventory row K9; old 1.6.2 task)
Preservation: the original K9 task text is planning/queue-hold/0530-9a09-K9-auto-captions.md and is embedded verbatim in the draft. Its acceptance lines are binding: engine downloaded on demand with pinned SHA-256; audio never leaves the device; transcripts encrypted with the project; release note goes to planning/queue/4956-prep-1.8.3.md (historical destination routed there).
Source (binding, read first): planning/roadmap/drafts/1.8.3/492003-CA-K9-runtime.md (full Goal, numbered checkpoints, binding acceptance); planning/roadmap/drafts/1.8.3/00-overview.md (licensing and safety).

## Goal
Reuse model manager and current Transcriber registration; licence-reviewed local executable/model downloaded only on user request as cancellable jobs, pinned publisher SHA-256, size shown, bounded retry, CPU fallback and optional GPU. No cloud transcription.

## Numbered checkpoints
1. Audit: read the Transcriber and model-manager code and their contracts; narrow Owns; choose the engine only after a licence review recorded in docs/DEPENDENCIES.md (no GPL/AGPL linked or bundled; model weights licence-checked). If no permissive engine is reachable, write a DEFERRED row and report blocked with what was tried. Done when the engine, licence and pinned digests are in the report.
2. Implement the bounded runtime: user-requested download job, pinned SHA-256 check, tamper, offline, cancel, lock/profile switch and retry fixtures; no download at app start; no plaintext protected audio, transcript or cache. Done when those fixtures pass.
3. Verify, document, commit: typecheck, targeted tests, full suite twice and build before the last commit; benchmark CPU and GPU honestly in the report; docs/MAP.md regenerated; commit `1.8.3 captions: 4924-CA-K9-runtime ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
