# Task

Status: queued
Id: AI-routing-per-task
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: medium
Owns: src/shared/ai/, src/main/ai/, src/renderer/src/components/ (AI routing settings only), test/ai-routing*.test.ts (new), docs/help/ai/
Must-not-touch: stable checkout/data, runner infrastructure, keyring internals (owned by AI-P)
Tests: npm run typecheck; test/ai-routing*.test.ts (new); test/ai-provider*.test.ts; full npm test and npm run build before the release's last commit
Depends: AI-P-provider-registry
Output: validated commit SHA, test output, screenshot of routing settings

## Goal
AI routing (old 1.6.16 AI routing, now 1.8.10): per-task provider and model choice (fast and cheap vs capable; local for private work). Optional multi-model review, off by default, with the cost shown before it runs.

## Numbered checkpoints
1. Audit the registry from AI-P and any existing task-to-model mapping. Done when the list of task types (assistant plan, captions, dubbing, songwriting, continuity, quick actions) is in the report.
2. Routing table per task type: provider, model, and privacy class. Protected content forces a local provider or per-use consent. Done when tests show protected content never routes to a cloud provider without consent.
3. Optional multi-model review: off by default; the estimated cost and provider list are shown before it runs and must be confirmed. Done when a test shows no second request is made without confirmation. Help page and screenshot.

## Binding
planning/replan/1.8.10-common-rules.md, rules 3 and 7.

## Manager decisions
- Multi-model review is opt-in per use, never a default.
