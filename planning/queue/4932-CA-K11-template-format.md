# Task

Status: queued
Id: 4932-CA-K11-template-format
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ project serialization (template save/load), src/main/ template import/export handlers, test/ template tests (new test/template.test.ts), docs/help/ (templates page), docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/template.test.ts plus existing project serialization tests; full npm test twice (report flaky) and npm run build before the last commit
Depends: 4923-CA-contract-audit
Output: validated commit SHA(s), actual test output, report planning/reports/4932-CA-K11-template-format.md
Coverage: K11 (inventory row K11; old 1.6.2 task)
Preservation: K11 acceptance in planning/queue-hold/0550-9a11-K11-project-templates.md (embedded verbatim in the draft) is binding: save as template, placeholders, built-in starters, import/export .mmtemplate (validated, size caps); protected media never put into a template; commit `Projects: templates`; release note goes to planning/queue/4956-prep-1.8.3.md.
Source (binding, read first): planning/roadmap/drafts/1.8.3/492011-CA-K11-template-format.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Extend existing project serialization to validated size-capped .mmtemplate zip with layouts, effects, text styles, transitions, backgrounds, music and export settings; preserve none/placeholders/include modes for non-protected media only. Strip profile data and absolute media paths.

## Numbered checkpoints
1. Audit: read project serialization, migration and the op layer; narrow Owns. Done when the template field list is derived from the project model and nothing is duplicated.
2. Implement the template format with size caps, zip validation (path traversal, zip bombs refused), stripping of profile data and absolute paths, and the three media modes (non-protected media only). Done when fixtures cover a template with protected media refused, a path-traversal zip refused, an oversized zip refused and an old project fixture still opening unchanged.
3. Verify, document, commit: typecheck, targeted tests, full suite twice and build before the last commit; commit `1.8.3 projects: 4932-CA-K11-template-format ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
