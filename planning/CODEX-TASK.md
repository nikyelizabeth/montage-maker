## STATE (updated 2026-11-22 by claude-opus)
Last commit: (this commit) FIX-BRANCH-UI-review
Done: 1, 2, 3, 4, 5, 6, 7, 8 (D9, U2, U3, U5-focus; D8 left for queue-hold), 9, 10
Next action: none; re-review 2100a141b queued.
Failing: test/scene3d-export-main.test.ts:113 flaky under parallel run (temp-folder race, unrelated; 6/6 alone)
Files in progress (uncommitted): none

# Task

Status: done
Output: see git log subject "FIX-BRANCH-UI-review" (claude-opus)
Model: opus
Agents: claude-opus
Id: FIX-BRANCH-UI-review
Release: 1.8.4
Lane: A
Size: medium
Depends: UIREVIEW-BRANCH-UI
Owns: src/renderer/src/components/BranchesDialog.tsx, src/renderer/src/components/BranchesDialog.css, src/renderer/src/components/BranchesHost.tsx, src/shared/commands.ts (branch.* only), src/shared/menuModel.ts (File > Branches only), docs/spec/2026-11-03-ui-command-map.md, test/branchesUi.test.ts, test/fixtures/shortcut-snapshot.json, test/fixtures/ui-feature-inventory.json, planning/app/checks/branch-ui.mjs, planning/app/shots/branch-*, docs/help/video/branches.md (new), docs/help/video/images/branches-*.png (new), docs/help/README.md (one link line), docs/MAP.md (regenerated), planning/reports/FIX-BRANCH-UI-review.md, planning/queue (one review file only)
Must-not-touch: src/shared/branches* (BRANCH-core), src/main/, native/, any baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/branchesUi.test.ts test/variationsUi.test.ts test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/commands.test.ts; harness via hw.ps1 check planning/app/checks/branch-ui.mjs 1366x768 all

# Goal
Fix the high/medium findings of planning/reports/UIREVIEW-BRANCH-UI.md (read it first; ids below refer to it). Board-less screen: judge against docs/spec/ux-guidelines.md and the Variations dialog. Shared components only (no raw <button>/<input>); if a toggle/segmented control is missing from src/renderer/src/ui, use the existing one the Variations/Quick-Advanced switch uses.

## Checkpoints
1. D2 + D4: branch picker in Compare/Merge and Keep mine / Take theirs become real selection toggles (shared segmented/toggle component, `aria-pressed` or radio semantics), visually distinct from the primary action button. Done when: branchesUi test asserts aria-pressed/checked state for picker and conflict choice; harness shot shows picker not styled as a primary button.
2. D3: the merge/compare dialog opens with focus on the first branch choice (or the list), never on the InfoTip; the popover is closed on open. Done when: harness check "InfoTip closed after opening Merge" passes and the description line is fully visible in the shot.
3. D5: Compare gets its own InfoTip text ("Comparing ...") and a "Show this branch" action for the picked branch (uses existing `switchToBranch`), so the `branch.compare` description is true; or change the description to what it does. Done when: test covers the Compare action/description and the shot shows it.
4. D6: the rename field is labelled for its purpose (e.g. "Rename <branch>" / "Branch name" grouped with Rename), visually grouped with the Rename button; Delete... separated from safe actions (U3). Done when: shot shows the grouping in mirage + light.
5. U1: File > Branches submenu trimmed to Branches..., New branch..., Next branch, Compare branches..., Merge branch...; rename/delete/resolveConflict commands stay registered (Ctrl K + dialog). Update command map doc + shortcut snapshot only if required. Done when: menu test/snapshot pass and qaUi/automation/uiSecurity set green.
6. D7: extend planning/app/checks/branch-ui.mjs to shoot, at 1366x768 in all 7 themes: switcher menu open, create form, delete confirm, history, compare, merge WITH changes and one conflict (make the branch differ through Ctrl K/registry commands or a renderer-store call inside the harness only - never add a production edit hook), File > Branches menu. Read every shot yourself.
7. D1: write docs/help/video/branches.md (what a branch is, switch, compare, merge with Keep mine/Take theirs, delete rules, one-undo-step, media never copied) with real harness screenshots copied via `npm run help:shot -- <src> <dst>`, a short tutorial, and a link in docs/help/README.md. Done when: page exists with at least 3 real shots.
8. Optional low items (else list them for queue-hold): D8 merge dialog with a long list, D9 visible reason for disabled Delete, U2 switcher shows "Branch" cue, U5 keyboard walk.
9. Before the final commit: full `npm test` (CSS touched), `npm run build`, `npm run docs:map:check`, the qaUi/shortcut/automation/uiSecurity set (AGENT-PROMPT rule 8). Report planning/reports/FIX-BRANCH-UI-review.md with a difference table re-checked against the new shots.
10. Queue the re-review `planning/queue/2100a141b-UIREVIEW-BRANCH-UI-fix.md` (copy the structure of the UIREVIEW-BRANCH-UI task: Model opus, Agents claude-opus, Lane A, Size small, Depends FIX-BRANCH-UI-review). Review-loop cap: that review is the LAST round; any further differences go to queue-hold, no second fix task.

## Manager decisions (already made by the reviewer)
- No side-by-side A/B playback (no contract); Compare stays a change list plus "Show this branch".
- No production edit hook for harness use; the harness may drive the renderer store/commands.
- Help page lives in lane A here (it was deferred to lane B with no task; the owner rule says the feature is not done without it).
- `planning/queue-hold/2100b21-UIREVIEW-BRANCH-UI-waiting.md` is superseded by UIREVIEW-BRANCH-UI (manager deletes it).
