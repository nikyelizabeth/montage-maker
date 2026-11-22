# Task

Status: queued
Id: 4937-CA-transcript-panel
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/renderer/ transcript panel (new component built from shared list/virtualised components), src/renderer/ selection sync with the Video and DAW timeline, test/ transcript panel tests, docs/help/ (transcript page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test <transcript panel test named in checkpoint 1>; full npm test and npm run build before the last commit
Depends: 4925-CA-K9-timed-track
Output: validated commit SHA(s), actual test output, UI screenshots, report planning/reports/4937-CA-transcript-panel.md
Coverage: NF-2 (inventory row, text-based editing panel)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492016-CA-transcript-panel.md (full Goal, numbered checkpoints, binding acceptance); docs/spec/ux-guidelines.md.

## Goal
Virtualized transcript panel synced both ways to Video and DAW timeline; speaker labels, search, word selection and accessible keyboard/list navigation.

## Numbered checkpoints
1. Audit: read the shared list and virtualisation components and the timeline selection model; narrow Owns. Done when the reused components are named.
2. Implement the virtualised panel with two-way sync, speaker labels, search and keyboard/list navigation. Done when fixtures cover sync from a timeline selection and from a word click, and a 2-hour transcript scrolls without rendering every word.
3. Verify, document, commit: in-app check of the panel with one screenshot and a UI self-check against the board; typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 captions: 4937-CA-transcript-panel ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
