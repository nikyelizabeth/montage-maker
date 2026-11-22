# Task

Status: queued
Id: 4952-CA-help-onboarding
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: docs/help/ (captions, text editing, podcast, boards, takes pages), docs/help COVERAGE file, src/renderer/ first-run welcome steps and contextual F1 links (existing help system), docs/journeys/, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test <help coverage test named in checkpoint 1>; full npm test and npm run build before the last commit
Depends: 4951-CA-debt-flags
Output: validated commit SHA(s), actual test output, help screenshots, report planning/reports/4952-CA-help-onboarding.md
Coverage: PQ-4 HD-1 HD-2 (help, onboarding and tutorials for the captions J2/J4/J7, podcast J3 and storyboard J6 stages)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492030-CA-help-onboarding.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Consolidate feature-owned offline help/COVERAGE and contextual F1, skippable welcome steps and tutorials for newly possible captions J2/J4/J7, podcast J3 and storyboard J6 stages.

## Numbered checkpoints
1. Audit: list every user-visible feature of this release that lacks a current help page or tutorial (feature-owned pages from 4924-4950 and 4942b); narrow Owns. Done when the gap list is in the report. Help is consolidated here, but no feature is marked complete without its own page.
2. Implement the help pages, COVERAGE entries, F1 links, skippable welcome steps and truthful tutorials for each newly possible stage. Done when the coverage test passes and each tutorial step matches the shipped UI.
3. Verify, document, commit: real screenshots from the app harness reviewed by eye; typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 help: 4952-CA-help-onboarding ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
