# Task

Status: queued
Id: 4857-MC-angle-switch
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: src/renderer/src/components/ multicam monitor and timeline, src/shared/commands.ts, src/shared/oplayer/ angle edits, docs/help/video/multicam-editing.md, test/ angle event fixtures
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4855-MC-timecode-sync; 4856-MC-audio-sync; 4849-TL-compound-ui
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Multicam monitor and angle switching during playback or at playhead; switch cuts are frame-aligned ordinary undoable events. Choose reference audio vs audio-follow-video explicitly. Virtualize angle list without fixed count and communicate measured capacity/proxy degradation.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Harness syncs generated angles, switches while playing, trims/replaces cut, undo/redo/save-close-reopen; audio reference stays continuous or follows explicit setting; keyboard accessible list, shortcut/search and low-end proxy screenshots pass.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.
