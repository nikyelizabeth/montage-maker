# Task

Status: queued
Model: sonnet
Agents: claude
Id: POLISH-v5-BRANCH-UI-leftovers
Release: visual polish v5 (manager places)
Lane: A
Size: small
Depends: UIREVIEW-BRANCH-UI-fix
Owns: src/renderer/src/components/BranchesDialog.tsx, src/renderer/src/components/BranchesDialog.css, planning/app/checks/branch-ui.mjs, planning/app/shots/branch-*, docs/help/video/branches.md, docs/help/video/images/branches-*.png, test/branchesUi.test.ts
Must-not-touch: src/shared/branches*, src/renderer/src/store/branches.ts, src/renderer/src/components/VariationsDialog.tsx (shared CONFLICT_TEXT stays as is for Variations), main, native, baselines

# Goal
Low leftovers from planning/reports/UIREVIEW-BRANCH-UI-fix.md (review-loop cap reached; verdict PASS). All low; none blocks release.

## Checkpoints
1. L1 focus ring: the first row of `.branch-list` (overflow: auto) has its focus ring clipped to a bottom line. Give the list a small inner padding (token) so the full ring shows. Done when: branch-manager shot shows a complete ring around the focused row in mirage, light, hc.
2. L2 wording: in the branch merge/compare conflict row use branch terms instead of the Variations sentence, e.g. "Changed in main and in Alt cut" (branch-local text; do not change CONFLICT_TEXT for Variations). Done when: test/branchesUi.test.ts asserts the branch sentence and no "master"/"variation" in branch dialogs; help text unchanged or updated to match.
3. L3: align the merge Notice in the manager with the list rows (same horizontal inset). Done when: manager shot shows aligned edges.
4. D8: harness shot of a merge list with enough changes to scroll (>= 8 items) in mirage + hc. Done when: shot exists and the footer stays visible at 1366x768.
5. D9: harness shot of the manager with the viewed branch selected, showing the disabled Delete with its visible reason. Done when: shot exists in mirage + light + hc.
6. U5: keyboard Tab walk through the manager and merge dialogs (order: radios/list → actions → footer; Escape closes). Done when: harness check passes.
7. L4: check File > Branches submenu highlight when opened by hover and by keyboard; highlight must be on "Branches", not "Home". Fix only if real (not a harness artifact). Done when: file-menu shot shows the right highlight or the report states it was a harness artifact with evidence.
Run typecheck + test/branchesUi.test.ts + the UI set from AGENT-PROMPT step 8 before committing.

## Manager decisions (already made)
- No side-by-side A/B playback; Compare is a change list plus "Show this branch".
- Harness drives the typed ops registry (window.__mmOps) to make branches differ; no production hook.
- Picker and conflict choice stay shared RadioGroup.
- Variations keeps its CONFLICT_TEXT; only branch dialogs get branch wording.
