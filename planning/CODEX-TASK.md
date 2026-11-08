## STATE (updated 2026-11-08 by claude)
Last commit: this commit (UX-keyboard-fidelity-controls cp1-4)
Done: cp1, cp2, cp3, cp4
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-keyboard-fidelity-controls
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-keyboard-finish-and-shots
Owns: OnScreenKeyboard + its CSS/tests; keyboard fidelity harness
Must-not-touch: native/ audio callback code, MIDI recording format, project data format

## Why
planning/reports/fidelity/keyboard.png shows the Keys tab does not yet match KeyboardV2.png.

## Checkpoints
1. Replace native select/range controls (velocity mode, velocity, scale) with the shared segmented pill controls as on KeyboardV2. Done when keyboard.png shows pills and typecheck + keyboardExtras tests pass.
2. Range bar visible above the keys; wheels and key height sized per the board. Done when the recomposed keyboard.png matches the board layout.
3. Per-profile keyboard prefs. Done when a test shows prefs persist per profile.
4. Recompose keyboard.png and music.png (app left, board right); full npm test + build before the last commit.

## Manager decisions
Pointer input holds one key at a time (by design); two-key shots use computer keys.
