# Task

Status: queued
Id: SW9-quick-actions
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/shared/assistant/, src/shared/commands.ts, src/renderer/src/components/ (quick action bar only), test/quickAction*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, studio-specific engines
Tests: npm run typecheck; test/quickAction*.test.ts (new); test/assistant*.test.ts; full npm test and npm run build before the release's last commit
Depends: AI-A-project-operations
Output: validated commit SHA(s), test output, screenshots of the preview

## Goal
Natural-language quick actions (CSV row SW-9): typed requests such as "make a vertical version with captions", "export stems for this song", "thumbnail from frame 01:23" become a previewed plan of validated cross-studio operations, one undo per plan, permissions per workspace.

## Numbered checkpoints
1. Audit the AI-A plan executor and the command registry. Done when the list of request types mapped to existing commands is in the report; requests with no existing command are listed as not done.
2. Parse a request into a plan of registered commands only (no free-form code). Ctrl K opens it. Done when tests cover three example requests and an unknown request returns "no plan" without side effects.
3. Preview, approval for destructive steps, one undo per plan, audit entry. Done when a test applies a multi-studio plan and one undo reverts it. Help page and screenshot inspected.

## Binding
planning/replan/1.8.10-common-rules.md, rules 4, 5 and 9. Commands registered only in src/shared/commands.ts (one implementation per command).

## Manager decisions
- Quick actions reuse commands and AI-A operations; no second execution path.
