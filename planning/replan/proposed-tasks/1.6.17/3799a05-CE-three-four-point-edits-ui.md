# Task

Status: proposed
Model: sonnet
Id: CE-3pt-ui
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-3pt-core
Owns: src/renderer/src/components (TimelineView.tsx, SourceMonitor.tsx), src/shared/commands.ts, src/renderer/src/store/keymap.ts, test/, docs/help
Must-not-touch: src/shared/montage core files (change only via CE-3pt-core)
Tests: npm run typecheck; command/keymap snapshot tests; one in-app real-click check; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Buttons, drag-from-source-monitor, and keys for insert / overwrite / replace / fit-to-fill, with timeline target indication and a result preview (ghost) before commit.

## Checkpoints
1. Audit current timeline drop targets and shortcut map (G4: keymap changes need migration for user-customised keys; defaults: `,` insert, `.` overwrite, F11 replace, Shift+F11 fit-to-fill, owner/manager may adjust).
2. Source-monitor buttons + drag to timeline; target lane highlight; Esc cancels. Done when keyboard-only and mouse paths both create one undo step.
3. Self-review table (board vs app) in the report, help page, screenshots in 3 themes.
