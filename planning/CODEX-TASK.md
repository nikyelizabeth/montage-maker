## STATE (updated 2026-11-22 by claude)
Last commit: (this commit) TL-sequence-tabs: pure editView/rewritePatchPaths module + test (Claude)
Done: checkpoint 1 (audit + design, senior-engineer reviewed; plan in planning/reports/TL-sequence-tabs.md); checkpoint 2a: src/renderer/src/store/sequenceView.ts + test/sequenceView.test.ts (3 pass, typecheck green)
Session 2 finding (claude): not wired this session. project.ts `emit`/deltaListeners/mirror (view windows)/markSaved/load all assume state.project is the canonical saved project, so publishing a view as state.project requires a canonical field read by save, autosave, delta replication, markSaved and view-window mirror first. Do that as its own small checkpoint (add `canonical` + `canonicalProject()` accessor, switch savers, tests with MAIN-only identity) BEFORE adding activeSequence/tabs.
Next action: wire it into store/project.ts: keep state.project canonical (save/delta/view-windows unchanged), add renderer-only activeSequence + per-sequence selection/playhead map; edit() runs the recipe on editView(state.project, active), rewrites patches with rewritePatchPaths before recording/emit; undo of a step switches active sequence; settlePicks on the view; sequence.remove guard. Caveat: components read getState().project.arrangement directly (~390 sites), so expose the view via useProjectState/getState for the editor only (decide: published state.project = view with canonical kept in a separate field, savers use canonical). Then SequenceTabs.tsx, sequence nav commands, export sequenceId, harness.
Failing: none
Files in progress (uncommitted): none from this task (test/fixtures/ui-feature-inventory.json was already dirty on entry; not mine)

# Task

Status: ready
Id: TL-sequence-tabs
Release: 1.8.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: TL-p2-contract
Owns: src/renderer/src/components/ sequence tab strip / timeline shell wiring for active sequence only; src/renderer/src/store/ per-sequence selection/playhead/view state; src/shared/commands.ts sequence navigation commands; test/ sequence-tab fixtures; planning/reports/TL-sequence-tabs.md; planning/app/checks/ for one harness if needed
Must-not-touch: docs/help (lane B); multicam implementation; compound breadcrumb UI (TL-compound); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; lane B UIREVIEW files
Tests: npm run typecheck; targeted sequence/store tests; harness create/switch/undo/save-reopen/export-target; full npm test + build before final if last A feature of stage
Patent: none

# Goal
Ship **sequence tabs + accessible command-search navigation** on top of existing `sequence.*` ops. Switching keeps per-sequence selection/playhead/view state and never alters another sequence or music content. Explicit active sequence and export target.

# Acceptance
- Harness: two sequences with distinct media; switch; undo; save/close/reopen; export each intended sequence.
- Keyboard/list alternative; Quick/Standard/Pro and â‰¤1280Ã—800; screenshots.
- Old projects with only MAIN sequence unchanged.

# Done when
Targeted tests + harness quote real output; typecheck green; ledger gap for tabs closed.

# Checkpoints
1. Audit TL-p2-contract + sequences.ts + TimelineView selection. Done when patch plan + Owns confirmed.
2. Implement tabs + per-sequence view state + commands. Done when harness acceptance passes.
3. Typecheck + targeted tests; commit.

# Manager rules (1.8.1 Advanced timeline part 2 + multicam)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.1.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge old 4847 acceptance into this Id; do not keep a parallel 48xx task.
- Sequence model already-done â€” UI only.
