## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-sequence-tabs-b: per-sequence zoom/scroll/playhead, harness reopen/export checks)
Done: cp1 reopen-keeps-both, cp2 export-target-active, cp3 view-restored-on-switch, cp4 typecheck + full npm test (6984 pass, 0 fail)
Next action: none (task done; report planning/reports/TL-sequence-tabs-b.md)
Failing: none
Files in progress (uncommitted): none

Status: done
Id: TL-sequence-tabs-b
Release: 1.8.1
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: TL-sequence-tabs
Owns: src/renderer/src/store/timelineView.ts per-sequence zoom/scroll; src/renderer/src/components/SequenceTabs.tsx; planning/app/checks/tl-sequence-tabs.mjs; test/ sequence fixtures; planning/reports/TL-sequence-tabs-b.md
Must-not-touch: docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts
Tests: npm run typecheck; targeted sequence/store tests; harness tl-sequence-tabs.mjs; full npm test before last commit
Patent: none

# Goal
Close the remaining TL-sequence-tabs acceptance: save/close/reopen keeps both sequences and the edit made in the second; the export target is the active sequence (verified through the real export request); per-sequence playhead + timeline zoom/scroll restored on switch.

# Checkpoints
1. Extend the harness: after the edit in sequence 2, save, reopen the file, assert 2 tabs, main unchanged, marker present only in sequence 2. Done when the check prints PASS for `reopen-keeps-both` and `edit-only-in-seq2`.
2. Export target: harness builds the export request while sequence 2 is active and asserts it carries sequence 2's arrangement (no actual encode needed). Done when PASS `export-target-active`.
3. Per-sequence playhead and timelineView zoom/scroll keyed by sequence id, cleared on remove. Done when a unit test plus a harness PASS `view-restored-on-switch`.
4. Screenshots at 1280x800 in Quick/Standard/Pro. Typecheck, targeted tests, full npm test, commit.

# Manager decisions
- Active sequence is renderer-only; the saved project format is unchanged (design A', senior-engineer reviewed, planning/reports/TL-sequence-tabs.md).
- Export reads state.project (the active sequence's view), so the export target is the active sequence by construction.
