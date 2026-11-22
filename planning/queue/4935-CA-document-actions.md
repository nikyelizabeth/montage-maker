# Task

Status: queued
Id: 4935-CA-document-actions
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/documents/ (action model; model.ts stays pure types/validators unless wired by this task), src/shared/oplayer (document-to-caption operations), src/renderer/ action dialog (existing components), test/ document action tests, docs/help/ (documents-to-captions page), docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test <document action test named in checkpoint 1>; full npm test and npm run build before the last commit
Depends: 4934-CA-alignment, 4931-CA-title-presets
Output: validated commit SHA(s), actual test output, report planning/reports/4935-CA-document-actions.md
Coverage: CA-DOC (inventory row, D11 docs-to-captions/voiceover)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492014-CA-document-actions.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
One source document explicitly creates captions, titles or voiceover via current operation/link model; preview and apply separately, preserve original and stable links. Reuse licensed local TTS or optional user-key provider; no silent document changes.

## Numbered checkpoints
1. Audit: confirm what the documents layer provides at activation HEAD (the draft overview says Documents are not wired to the app); narrow Owns; list the missing wiring. Done when the dependency on Documents is either met or the task is recorded as blocked with the missing prerequisite.
2. Implement the explicit actions (captions, titles, voiceover) as preview then apply operations with links to the source. Done when fixtures show the document is byte-identical after each action, preview changes nothing, and undo restores the timeline.
3. Verify, document, commit: typecheck, targeted tests, full suite and build before the last commit; TTS only via licensed local or user-key provider with explicit consent; commit `1.8.3 documents: 4935-CA-document-actions ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
