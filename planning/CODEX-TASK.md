## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (VAR-UI-manager commit)
Done: CP1 commands + switcher, CP2 inheritance + conflict UI, CP3 themes/shots + inventory + full npm test (7163 tests, 0 fail)
Next action: none for this task; UIREVIEW-VAR-UI-manager is queued (2100a111).
Failing: none
Files in progress (uncommitted): none (unrelated pre-existing planning edits are not mine)

# Task

Status: done
Id: VAR-UI-manager
Release: 1.8.4
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: VAR-core
Owns: src/renderer/src/components/Variations*.tsx (new); src/shared/commands.ts (variation.* registrations only); src/shared/menuModel.ts (File â€º Variations entries); src/renderer inspector inherit/override section only; test/ui/ baselines for touched rows only; planning/app/checks/ one harness; planning/app/shots/var-*; planning/reports/VAR-UI-manager.md; npm run ui:inventory artifact if regenerated
Must-not-touch: docs/help (lane B); BRANCH-* UI files; VAR-export-recipes export chip files except documented hooks; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; storage/crypto internals; second page/studio selector
Tests: npm run typecheck; command/menu snapshot tests; npm run ui:inventory; targeted qa:ui pages; one harness via planning/hw.ps1 (create vertical variation, override clip, change master, conflict, resolve); full suite before final if CSS/tokens
Patent: none

## Platform fit
- Reuses: shared dialogs/lists/badges/tokens, command registry, Library thumbnails, export chip pattern.
- Registers: variation.create/duplicate/switch/delete/resolveConflict (+ exportAll only if VAR-export-recipes already landed â€” else stub command deferred to that task).
- Specialised: inherit badge + â€œReset to masterâ€ in variation view; master shows variation count.
- New shared pattern?: conflict view (gallery once; BRANCH-UI reuses).
- Priority: Primary = variation switcher in studio bar secondary; Secondary = inspector inheritance; Advanced = conflict panel; Rare = kind settings.
- No second page selector (owner rule).

# Goal
UI for creating, switching, previewing and managing variations, inheritance badges, reset-to-master, and the conflict view (master vs mine). Fold old 4974 (+ draft manager/conflicts UI). Preview uses the shared resolver â€” no second player path. Help text stays behind â€œ?â€.

# Acceptance
- Commands registered once; Ctrl K finds them; switch changes preview via resolver.
- Inspector inherit/override + undoable reset; keyboard reachable; menu row present; all themes readable.
- Conflict list applies resolutions through VAR-core; undo works; lock mid-resolve leaves project unchanged.
- No mockup board: report states board-less + self-check table + screenshots (7 themes).
- Never deletes media/sources; never overwrites project file outside sealed save path.

# Done when
Harness + targeted tests quote real output; report + shots committed; UIREVIEW may start.

# Checkpoints
1. Commands + switcher. Done when Ctrl K + preview switch proven.
2. Inheritance + conflict UI. Done when acceptance fixtures + harness pass.
3. Themes/shots + inventory; typecheck; commit.

# Manager rules (1.8.4 Linked variations + branching)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; never delete/overwrite existing project, version, or key; protected projects never write plaintext.
- No network calls or paid services; no GPL/AGPL deps.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.4.
- Taskbar-safe UI; UI/UX excellence; help-text-out-of-the-way.

# Manager decisions
- Keep â†’ 2100a11 from 4974; Size large â‡’ UIREVIEW-VAR-UI-manager required.
- Switcher is a control, not a page selector.

## Manager notes
- Shared ui components only; run test/ui/qaUi.test.ts before finishing. Never delete or overwrite an existing project/version.
