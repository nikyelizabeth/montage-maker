## STATE (updated 2026-11-22 by claude)
Last commit: (this commit) TL-sequence-tabs: store activeSequence + view-space edit/undo (Claude)
Done: checkpoint 1 (audit + design, senior-engineer reviewed; plan in planning/reports/TL-sequence-tabs.md); 2a: store/sequenceView.ts + test/sequenceView.test.ts; 2b: ProjectState.canonical (== project today; set in emit/mirror), App.tsx sessionOf/saveProject/rename/markSaved and replication.toShared use canonical; store.test.ts canonical test. typecheck green; store/replica/sequenceView tests 27 pass.
2c store part DONE (commit above): ProjectState.activeSequence + setActiveSequence(id); edit() works on the view with patches/inverse rewritten to canonical space; Step.sequence so undo/redo switch back; no recipe regeneration for non-primary; load/mirror reset to main; removed/unknown sequence falls back to main; store.test.ts test; store/replica/sequenceView tests 28 pass, typecheck green.
2d selection DONE: store/selection.ts stashes/restores selection per active sequence (test/selectionSequence.test.ts is a smoke only; real-key coverage belongs to the harness). Video playhead is not in a store (Preview component), timeline zoom/scroll lives in store/timelineView.ts (per project path): per-sequence playhead/view to be done in SequenceTabs wiring.
2e DONE: export/interchange need no change (they read state.project = the active sequence's view, so the export target is the active sequence by construction; decision recorded). store/sequenceNav.ts (openable/step/cycle/addSequence + registerSequenceCommands), commands timeline.nextSequence/prevSequence/newSequence (+tier, command-map doc), components/SequenceTabs.tsx mounted first in TimelineView footer (renders only with >=2 sequences; arrow keys move), .tl-seq-* CSS, test/sequenceNav.test.ts. typecheck green; commands/sequenceNav/store/sequenceView/shortcuts tests pass (51+14).
Next action: one harness in planning/app/checks/ (create 2nd sequence via Ctrl K, switch, edit, undo, save/reopen, export target; screenshots at 1280x800), per-sequence playhead/zoom if cheap, planning/reports/TL-sequence-tabs.md, then full npm test + build, HANDOFF/CHECKLIST, queue follow-ups, Status done.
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
