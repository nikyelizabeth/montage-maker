# Task

Status: queued
Id: AI-A-project-operations
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/shared/assistant/, src/shared/documents/, src/main/ai/, src/renderer/src/components/ (assistant plan preview only), test/assistant*.test.ts, test/ai-operations*.test.ts (new), docs/help/ai/
Must-not-touch: stable checkout/data, runner infrastructure, project file format except the audit-history addition below, media-access contract
Tests: npm run typecheck; existing assistant tests; test/ai-operations*.test.ts (new); test/projectFile.test.ts; full npm test and npm run build before the release's last commit
Depends: AI-P-provider-registry
Output: validated commit SHA(s), test output, screenshots of plan preview

## Goal
AI that acts on projects (CSV row AI-A): action plans executed only through validated Mirage operations (existing assistant operation schema), preview and diff, approval for destructive actions, one undo transaction per applied plan, audit history, prompt-injection defences, capability-based permissions per workspace.

## Numbered checkpoints
1. Audit the existing assistant operation schema and its validator. Done when the reused schema and the missing pieces are listed.
2. Plan execution: a plan is a list of validated operations; a preview shows a diff; destructive operations (delete, overwrite, publish, export over a file) need explicit approval; one applied plan = one undo transaction; the audit entry (time, plan, operations, approver) is stored in the project's history. Done when tests show: an invalid operation rejects the whole plan; an approval-less destructive plan does not apply; one undo reverts a whole plan.
3. Prompt-injection defences: text from documents, web pages and media is passed as data with a fixed template and cannot add operations outside the schema; permissions per workspace checked per operation. Done when a test with an injected "delete all clips" string inside a media title produces no destructive operation. Docs and help page written.

## Binding
planning/replan/1.8.10-common-rules.md, especially rules 4 and 5. Protected content never sent to cloud without per-use consent.

## Manager decisions
- Operations are validated against the existing schema; no new operation language.
- Audit history is stored in the project file as an additive key; old projects open unchanged (migration test required).
