# Task

Status: queued
Id: 4927-CA-T3-font-catalog
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/renderer/src/text/fonts.ts, src/shared/ font catalog types (types.ts ImportedFont), src/main/ font file copy handler, test/ font tests (new test/fontCatalog.test.ts), docs/help/ (fonts page), docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/fontCatalog.test.ts; full npm test twice (report flaky) and npm run build before the last commit
Depends: 4923-CA-contract-audit
Output: validated commit SHA(s), actual test output, report planning/reports/4927-CA-T3-font-catalog.md
Coverage: T3 (inventory row T3; old 1.6.34 task)
Preservation: T3 acceptance in planning/queue-hold/0900-9f03-T3-font-manager.md (embedded verbatim in the draft) is binding, with the current proprietary-safe licence policy and protected-profile rules overriding its permissive wording. Font names in protected projects must not leak to global caches. Release note goes to planning/queue/4956-prep-1.8.3.md. Commit subject: `Text: font manager`.
Source (binding, read first): planning/roadmap/drafts/1.8.3/492006-CA-T3-font-catalog.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Extend existing installed/imported font APIs with preview, favourites, recents and missing-font warnings. User-added fonts copied through current file access; project-specific font metadata stays profile-local and encrypted.

## Numbered checkpoints
1. Audit: read renderer text/fonts.ts (imported FontFace loading, installedFonts API) and types.ts ImportedFont; narrow Owns. Done when the existing loader is confirmed as the only font loader and the gaps are listed.
2. Implement: catalog with preview text, favourites, recents, missing-font warnings on project open; user fonts copied into app data; project font metadata encrypted and profile-local. Done when fixtures cover missing font, duplicate family, favourite/recent persistence and that protected font names never reach a shared cache.
3. Verify, document, commit: typecheck, targeted tests, full suite twice and build before the last commit; in-app check of the font panel (one screenshot); commit `1.8.3 text: 4927-CA-T3-font-catalog ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
