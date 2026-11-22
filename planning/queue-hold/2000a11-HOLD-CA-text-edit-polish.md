# Task

Status: queued
Model: sonnet
Id: POLISH-CA-text-edit
Release: 1.8.3
Lane: A
Size: small
Depends: UIREVIEW-CA-text-edit-fix
Owns: src/renderer/src/components/TranscriptPanel.tsx, src/renderer/src/styles.css (transcript-* only)
Must-not-touch: native/, src/main/

## Goal
Low findings from planning/reports/UIREVIEW-CA-text-edit.md (visual polish v5 batch).

## Checkpoints
1. L1: rename filler-list "Reject all" to "Clear ticks". Done when: qaUi test passes.
2. L3: "Find a word" shows hit count and next/previous (Enter / Shift+Enter). Done when: harness finds 2 hits and Enter seeks to the second.
3. L4: move "Word times are estimated within each sentence." into a small "?" popover/tooltip. Done when: shot shows no permanent line.
4. L5: align Video select and Find a word field like other inspector rows. Done when: shot at 1280x800 reviewed.
