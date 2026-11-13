# Task

Status: proposed
Model: opus
Agents: claude-opus
Id: CE-trim-ui
Release: 1.6.17
Lane: A
Size: large
Major: yes
Depends: CE-trim-core, CE-monitors
Owns: src/renderer/src/components (TrimMode.tsx new, TimelineView.tsx, PreviewPlayer.tsx), src/renderer/src/store, src/shared/commands.ts, test/, docs/help
Must-not-touch: src/shared/montage core (change via CE-trim-core)
Tests: npm run typecheck; command/keymap tests; two in-app checks (dynamic trim while playing, Esc restore); full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Trim mode: select an edit point (cut between two clips) and get a two-up view (outgoing | incoming frame) in the program monitor; trim by keys `,` `.` (1 frame) Shift (10 frames), dynamic trim with J/K/L while playing (J/L run the edit point, K stops and commits), tool switch ripple / roll / slip / slide (B, N, Y, U per E1; Shift+T toggles trim mode).

## Checkpoints
1. Audit current tool modes in TimelineView/keymap. Done when conflicts with existing keys are listed and resolved (G4 migration for user-customised keys).
2. Two-up view + keyboard trim + dynamic J/K/L trim using existing reverse playback; timecode readout of the applied delta. Done when one gesture = one undo step and Esc restores the snapshot.
3. Self-review table + 3 themes + 150% screenshots, help page, UIREVIEW queued.
