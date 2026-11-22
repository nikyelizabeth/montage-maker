# Task

Status: queued
Id: 4950-CA-take-stacks
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/renderer/ take stack and moment view (existing components), src/shared/oplayer (confirm, split and choose operations), test/ take stack tests (new test/takeStacks.test.ts), docs/help/ (takes page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/takeStacks.test.ts; full npm test and npm run build before the last commit
Depends: 4949-CA-take-recognition
Output: validated commit SHA(s), actual test output, UI screenshots, report planning/reports/4950-CA-take-stacks.md
Coverage: SP-1 and PW-9 (take stacks and moment view)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492028-CA-take-stacks.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Video and Music share take stacks and moment view, confirm/split links, audition/choose alternate through operations; preserve camera/audio/burst/version/derived relationships from earlier graph.

## Numbered checkpoints
1. Audit: read the moment view and take candidates from 4949; narrow Owns. Done when the shared stack component and the studios that use it are named.
2. Implement take stacks in Video and Music with confirm, split and choose-alternate as operations. Done when fixtures show a choose-alternate is one undo step and camera, burst and version links survive a split.
3. Verify, document, commit: in-app check of one take stack with one screenshot in Video and one in Music; typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 takes: 4950-CA-take-stacks ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
