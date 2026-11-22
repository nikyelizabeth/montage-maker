# Task

Status: queued
Id: 4853-TL-E6-E7-residual
Release: 1.8.1
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/commands.ts, src/shared/shortcuts.ts, src/renderer/src/store/project.ts, src/renderer/src/components/ Keyboard and History, test/ shortcuts and history fixtures, docs/help/video/keyboard-history.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 4843-TL-audit-contract; 4847-TL-sequence-tabs
Output: validated checkpoint SHA(s), actual test output, journey evidence and report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md

## Goal
Complete only missing shortcut editor/search/rebind/conflicts/reset/default/Premiere-like/Resolve-like preset maps and untrusted JSON import/export; J/K/L reverse-stop-forward repeated shuttle and K+J/L frame step; dock/pop-out session History names/time/jump/grey redo. Never copy competitor assets/UI.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Malformed/oversized/prototype JSON refused; command conflicts/typing/locked/Combined scopes tested; one compound/angle edit has meaningful undo; lock/logout/decoy clears history and detached replicas; harness Keyboard + History behavior verified.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.

## Preservation: E6 and E7 original acceptance verbatim
The originals follow without edits. Historical version/prep-file/commit-name routing maps to the current milestone; original behavior and stronger checks remain acceptance. Current commit subject adds release/Id/agent as required. Already-shipped criteria are regression-only.

# Task

Status: queued
Model: sonnet
Id: E6-shortcuts

## Goal: Customisable keyboard shortcuts and J/K/L (owner request 2026-11-03 16:17, for 1.6.32)
Shortcut editor (Preferences > Keyboard): search, rebind, conflicts, reset; preset maps (Montage Maker default, Premiere-like, Resolve-like); import/export JSON. J/K/L shuttle (J reverse, K stop, L forward, repeated presses speed up, K+J/L frame step) using the existing reverse playback.

- Commit: `Keyboard: custom shortcuts and J/K/L shuttle`.
- Release note goes into planning/queue/0790-9dy-prep-1.6.32.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.

# Task

Status: queued
Model: sonnet
Id: E7-history-panel

## Goal: Edit history panel (owner request 2026-11-03 16:17, for 1.6.32)
A History panel listing undo steps with names (from op batches) and time; click to jump back (undo to that point), redo stack shown greyed; survives in session only; dockable/pop-out.

- Commit: `Edit history panel`.
- Release note goes into planning/queue/0790-9dy-prep-1.6.32.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
