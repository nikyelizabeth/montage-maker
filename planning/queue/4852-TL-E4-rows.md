# Task

Status: queued
Id: 4852-TL-E4-rows
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: src/shared/ existing panel/music row model and ops, src/renderer/src/components/ timeline row labels, src/renderer/src/preview/, test/ row fixtures, docs/help/video/tracks.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4843-TL-audit-contract; 4847-TL-sequence-tabs
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Finish missing named colour-coded rows plus hide, lock/mute/solo across panel/music rows using current track definitions. Lock forbids edits; mute keeps content while hiding/silencing Preview/export; solo audio/picture follows original scope.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Name/colour/hide persistence, lock enforcement across commands, mute Preview/export, solo scoped behavior and undo pass; hidden content remains discoverable and unchanged across complexity levels; harness screenshots and real output comparison.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.

## Preservation: original acceptance verbatim
The original follows without edits. Historical version/prep-file/commit-name routing maps to the current milestone; original behavior and stronger checks remain acceptance. Current commit subject adds release/Id/agent as required. Already-shipped criteria are regression-only.

# Task

Status: queued
Model: sonnet
Id: E4-track-lock-mute-solo

## Goal: Track lock, mute and solo (owner request 2026-11-03 16:17, for 1.6.32)
Per panel row and music row: lock (no edits), mute (hidden/silent in Preview and export, kept in the project), solo (only this row's audio, or only this panel's picture in the Preview). Icons in the row label; ops with undo.

- Commit: `Timeline: track lock, mute and solo`.
- Release note goes into planning/queue/0790-9dy-prep-1.6.32.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
