# Task

Status: proposed
Model: sonnet
Id: CE-keyboard-first
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-3pt-ui, CE-trim-ui, CE-jl-cuts, CE-disable-clip, CE-edit-index, CE-match-frame
Owns: src/shared/commands.ts, src/renderer/src/store/keymap.ts, src/renderer/src/components (focus handling only), test/, docs/help
Must-not-touch: native/
Tests: npm run typecheck; command/keymap snapshot tests; keyboard-walk check (planning/app/checks, tag `// check: regression`); full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Keyboard-first editing pass: every action in this release (mark in/out, 3/4-point edits, trim, match frame, J/L, disable, subclip, markers, lane lock/sync lock, edit index, monitors) is reachable with the keyboard and Ctrl K, with a logical focus order, visible focus, no key conflicts, and a printable shortcut sheet from the registry.

## Checkpoints
1. Generate the command/shortcut table for the release; list conflicts with existing keys and the user-customised key migration (G4). Done when no conflict remains or each is resolved in writing.
2. A keyboard-only walk (no mouse): mark a source range, 3-point insert, trim with J/K/L, J cut, disable, undo, export. Done when the check passes and its output is quoted.
3. Help page "Keyboard editing" + shortcut sheet; screenshots.
