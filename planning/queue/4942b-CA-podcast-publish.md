# Task

Status: queued
Id: 4942b-CA-podcast-publish
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: medium
Owns: exact allowlist narrowed at checkpoint 1: src/shared/podcast/ (new pure feed builder), src/main/ publish job and credential access through the existing OS key vault wrapper, src/renderer/ podcast publish panel (existing components), test/podcastFeed.test.ts and test/podcastPublish.test.ts (new), docs/DEPENDENCIES.md, docs/SECURITY.md, docs/help/ (podcast page), docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md, planning/roadmap/DEFERRED-FEATURES.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, recording guards, other lanes' active ownership; no hosting service of ours
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/podcastFeed.test.ts test/podcastPublish.test.ts; full npm test twice (report flaky) and npm run build before the last commit
Depends: 4942-CA-podcast-camera-export
Output: validated commit SHA(s), actual test output, feed validation output, report planning/reports/4942b-CA-podcast-publish.md
Coverage: NF-8 podcast publishing (owner 2026-11-12 19:07 PT; planning/roadmap/ADDENDUM-SUITE-GAPS-2026-11-12.md row "Podcast RSS publishing to the user's own storage"). Added by the planner after the draft set: not in drafts/1.8.3.
Source (binding, read first): planning/roadmap/ADDENDUM-SUITE-GAPS-2026-11-12.md; planning/roadmap/drafts/1.8.3/00-overview.md (licensing and safety); the binding acceptance section of planning/roadmap/drafts/1.8.3/492021-CA-podcast-camera-export.md.

## Goal
Generate a valid podcast RSS 2.0 feed for the show: episodes (audio/video exports from 4942), chapters (Podcasting 2.0 chapters JSON), show notes (escaped, length-capped), artwork (size-checked). Upload the feed and episode files to the user's own storage over SFTP, S3-compatible or WebDAV. Credentials stay in the OS key vault, never in the project file or logs. We run no hosting service.

## Numbered checkpoints
1. Audit and licence review: confirm the existing key vault wrapper, job queue and export outputs; choose SFTP, S3 and WebDAV client libraries only if MIT, BSD, Apache-2.0 or ISC; record each in docs/DEPENDENCIES.md. Anything needing a paid or restricted licence becomes a DEFERRED-FEATURES row and is not built. Done when the chosen modules and licences are in the report.
2. Implement: the feed builder is pure shared code and deterministic for a fixed input (escaped XML, schema-checked fixture). The publish job is an explicit user action that first shows exactly what will be uploaded (file names, sizes, host without credentials), supports progress, cancel and bounded retry, and uploads the feed last so it never points to a missing file. Protected sources are refused: no plaintext staging and no upload of protected media. SFTP host keys are pinned on first use and a changed key blocks the upload. Done when fixtures cover invalid or oversized metadata rejected, deterministic feed output, feed uploaded last, a changed host key blocked, a protected source refused, and credentials absent from logs and the project file.
3. Verify, document, commit: typecheck, targeted tests, full suite twice and build before the last commit; help page with a real screenshot of the publish panel; SECURITY.md updated; commit `1.8.3 podcast: 4942b-CA-podcast-publish ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
