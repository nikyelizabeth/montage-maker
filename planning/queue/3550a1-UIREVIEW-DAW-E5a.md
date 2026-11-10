# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E5a
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E5a-native-editor-surface-and-wiring (3550a)
Owns: planning/reports/UIREVIEW-DAW-E5a.md, planning/app/shots/*, planning/queue (one fix task + one review only)
Must-not-touch: src/*, native/*, stable install and its data

## Goal
Independent UI review of the plugin editor button, the "Plugin editors" dock list and the native editor window placement from 3550a, following planning/templates/UIREVIEW-TEMPLATE.md: read the app shots (every theme, 1366 and 1440, 100/150 %), check usability (discoverable, consistent with the insert strip and dock, Ctrl K commands present, refusal text truthful), write a difference table and verdict. On high/medium findings queue ONE fix task 3550a1a plus one review after it (review-loop cap applies).
