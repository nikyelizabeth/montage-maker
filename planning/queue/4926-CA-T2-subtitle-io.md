# Task

Status: queued
Id: 4926-CA-T2-subtitle-io
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/montage/text.ts (SRT path), src/renderer/ text import UI (existing ScriptDialog.tsx / TextPanel.tsx only), src/main/ import/export handlers, test/text*.test.ts, new test/subtitleIo.test.ts, docs/help/ (captions page), docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/subtitleIo.test.ts test/text.test.ts; full npm test twice (report flaky) and npm run build before the last commit
Depends: 4923-CA-contract-audit
Output: validated commit SHA(s), actual test output, report planning/reports/4926-CA-T2-subtitle-io.md
Coverage: T2 (inventory row T2; old 1.6.34 task; model raised to sonnet because it parses untrusted files)
Preservation: T2 acceptance in planning/queue-hold/0890-9f02-T2-srt-import.md (embedded verbatim in the draft) is binding: import SRT/VTT into a text track keeping timing, offset/scale option, encoding detection, re-export; commit `Captions: SRT and VTT import`; release note goes to planning/queue/4956-prep-1.8.3.md.
Source (binding, read first): planning/roadmap/drafts/1.8.3/492005-CA-T2-subtitle-io.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Extend existing SRT import and reuse player.ts srtToVtt/parseVtt behaviour instead of replacing them: bounded SRT/VTT parse, encoding detection, offset/scale, preserve timing and re-export. Reject malformed/oversized files safely.

## Numbered checkpoints
1. Audit: read the existing SRT import in src/shared/montage/text.ts and the player.ts VTT helpers; narrow Owns. Done when the gaps (VTT, encoding, offset/scale, export) are listed and the existing SRT behaviour is pinned by a test.
2. Implement: bounded parser with size caps, encoding detection, offset/scale, VTT support, re-export; malformed and oversized inputs rejected with a clear message and no partial import. Done when fixtures cover BOM/UTF-16/Windows-1252 files, overlapping cues, empty cues, oversized input and round-trip timing.
3. Verify, document, commit: typecheck, targeted tests, full suite twice and build before the last commit; help text; commit `1.8.3 captions: 4926-CA-T2-subtitle-io ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
