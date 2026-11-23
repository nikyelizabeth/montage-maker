## STATE (updated 2026-11-22 by Claude)
Last commit: 119142d28 CA-take-stacks-ui CP2 (CP3 commit follows; task DONE)
Done: CP1 store ops + test/takeStacksStore.test.ts; CP2 TakeStackFields.tsx in ClipInspector, held takeStack.stackSuggested/confirm (commands.ts, commandMeta HELD_ID, shortcut snapshot, command map doc); qa UI test set 91 pass + automation 90 pass
Next action: none; CP3 done (harness ALL PASS 10, report planning/reports/CA-take-stacks-ui.md). UIREVIEW-CA-take-stacks waits in queue-hold (manager places it).
Failing: test/checkRegistry.test.ts: untagged temp file uireview-mc-switch-themes.mjs (not ours, untracked)
Files in progress (uncommitted): none after CP1 commit

# Task

Status: done
Id: CA-take-stacks-ui
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: CA-take-stacks
Owns: src/renderer take-stack UI (extend ClipInspector alternates section or a small TakeStacks panel); src/renderer/src/store/clipEdits.ts take-stack ops only; src/shared/commands.ts takeStack.* only; test/takeStacks*.test.ts; planning/reports/CA-take-stacks-ui.md; planning/app/checks/ one harness; planning/app/shots/ca-takes-*
Must-not-touch: deleting music take lanes; podcast UI; TranscriptPanel; board editors; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; silent media deletion
Tests: npm run typecheck; test/takeStacks.test.ts test/clipAlternates.test.ts; node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; harness via planning/hw.ps1; full npm test + build before the last commit
Patent: none

# Goal
Wire the finished pure logic in `src/shared/montage/takeStacks.ts` (stackView, recognizeTakeGroups, stackGroup, swapTake, splitTake, confirmStack, stackRefusal) into the UI with undoable store ops.

# Checkpoints
1. Store ops in clipEdits.ts (one undo step each): stackGroupOnSelected(group), swapTakeOnSelected(altId), splitTakeOnSelected(altId, places new clip on the next free lane at same timing), confirmStackOnSelected (reuse pickFinal semantics). Done when a store test covers do/undo/reopen with originals retained.
2. UI: take-stack section in ClipInspector (shared Button/components only): suggested groups from recognizeTakeGroups over the project library (protected items excluded, refusal text shown), list of stacked takes with Swap / Split, Confirm with a visible "originals stay in the library" note. Register takeStack.* commands (held, not in exposed-commands.json). Done when qa UI tests above pass.
3. Harness + screenshots in the 2000+ themes needed (1-2 checks), menu row present; document list-size budget (recognition caps at 5000 items). Then full npm test + build, then queue UIREVIEW-CA-take-stacks.

# Manager decisions
- Manual stacks and logic shipped in CA-take-stacks; recognition is name-stem + length only (no paid SDKs, no audio fingerprint); fingerprint/transcript/framing recognition goes to 1.8.3b.
- UIREVIEW-CA-take-stacks required after this task.
