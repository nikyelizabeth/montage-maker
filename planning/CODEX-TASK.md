## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (BRANCH-UI)
Done: 1 switcher + commands, 2 compare/merge/conflicts, 3 themes/shots/inventory
Next action: none for this task; UIREVIEW-BRANCH-UI is queued as 2100a141
Failing: none (scene3d-export-main temp-dir assertions flake only under test concurrency)
Files in progress (uncommitted): none

# Task

Status: done
Id: BRANCH-UI
Release: 1.8.4
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: BRANCH-core
Owns: src/renderer/src/components/Branches*.tsx (new); src/shared/commands.ts (branch.* registrations only); src/shared/menuModel.ts (branch entries); reuse conflict view from VAR-UI / shared conflicts UI module; planning/app/checks/ one harness; planning/app/shots/branch-*; planning/reports/BRANCH-UI.md; test/ui/ baselines for touched rows only; npm run ui:inventory if regenerated
Must-not-touch: docs/help (lane B); Variations*.tsx except shared conflict import; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; storage/crypto internals; second page/studio selector
Tests: npm run typecheck; command/menu snapshot tests; npm run ui:inventory; targeted qa:ui; harness via planning/hw.ps1 (create branch, A/B compare, selective merge, conflict, undo); full suite before final if CSS/tokens
Patent: none

## Platform fit
- Reuses: shared dialogs/lists/tokens, command registry, **same conflict view** as variations, snapshot labels.
- Registers: branch.create/switch/rename/delete/compare/merge/resolveConflict; Ctrl K; menu entries.
- Specialised: A/B compare transport (what plays from each side per contract); merge picker per track/clip/mix setting.
- Priority: Secondary = branch switcher near variation switcher; Advanced = compare/merge panels; Rare = history browser.
- No second page selector.

# Goal
UI for branch switch, history, A/B compare, and selective merge with the shared conflict view. Fold old 4984. Help text behind â€œ?â€.

# Acceptance
- Commands once; Ctrl K; switch uses BRANCH-core (snapshot path); never duplicates media.
- A/B compare matches contract (preview sides); merge picker applies planMerge; conflicts resolve through shared model; whole merge one undo step.
- Lock mid-merge leaves project unchanged; menu row present; 7 themes readable; board-less fidelity table in report.
- Never deletes media on branch delete; main undeletable in UI.

# Done when
Harness + targeted tests quote real output; report + shots committed; UIREVIEW may start.

# Checkpoints
1. Switcher + history + commands. Done when harness switch proven.
2. A/B + merge + conflicts. Done when acceptance + harness pass.
3. Themes/shots + inventory; typecheck; commit.

# Manager rules (1.8.4 Linked variations + branching)
- Project format changes additive only; never delete/overwrite existing project/version/key; protected plaintext forbidden.
- No network/paid/GPL; RT audio never waits; desktops 2/3/4; nothing in exposed-commands.json; decoy unchanged.
- PREP MUST bump package.json/package-lock.json to 1.8.4.
- Taskbar-safe UI; UI/UX excellence; help-text-out-of-the-way.

# Manager decisions
- Keep â†’ 2100a14 from 4984; Size large â‡’ UIREVIEW-BRANCH-UI required.
- Reuse conflict view â€” do not fork a second conflict UI.

## Manager notes
- Apply the VAR-contract branch must-fix items (branch names stay inside the encrypted envelope; never delete or overwrite a project/branch). Shared ui components; run test/ui/qaUi.test.ts before finishing.
