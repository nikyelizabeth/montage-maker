# Task

Status: queued
Id: 4928-CA-font-download-export
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/main/ font download job (existing download/validation path), src/renderer/src/text/fonts.ts (export resolution only), test/fontDownload.test.ts (new), docs/DEPENDENCIES.md, docs/help/ (fonts page), docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/fontDownload.test.ts test/fontCatalog.test.ts; full npm test and npm run build before the last commit
Depends: 4927-CA-T3-font-catalog
Output: validated commit SHA(s), actual test output, report planning/reports/4928-CA-font-download-export.md
Coverage: T3 (inventory row T3)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492007-CA-font-download-export.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Add optional on-demand Google Fonts through validated existing downloads, retain per-font licence/notices and exact export font file resolution. Respect redistribution and embedding restrictions.

## Numbered checkpoints
1. Audit: read the existing download and validation path; confirm the Google Fonts licence per family (OFL or equivalent) and record it. Done when only fonts with an embeddable licence are offered, recorded in the report.
2. Implement: on-demand download as a cancellable job with pinned hashes, cache, licence and notice shown; export resolves the exact font file. Done when fixtures cover tampered font file, offline, cancel and an embedding-restricted font refused.
3. Verify, document, commit: typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 text: 4928-CA-font-download-export ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
