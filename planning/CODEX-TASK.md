# Task

Status: done
Id: FIX-CA-boards-review
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: UIREVIEW-CA-boards
Owns: storyboard/brainstorm board renderer files from CA-boards; src/shared/commands.ts (documents.newStoryboard only); its harness check + shots
Must-not-touch: lane B help files; docs/automation/exposed-commands.json (new command stays held unless reviewed); stable checkout/data; runner scripts

## Goal
Fix M1-M3 in planning/reports/UIREVIEW-CA-boards.md (one FIX round):
1. M1: link status text must follow undo/redo (derive from the document, not local state); shoot link -> undo.
2. M2: shots of empty, refusal/error and protected states.
3. M3: storyboard documents show "Storyboard" (not "Mind map") in tree/name row; add a documents.newStoryboard command beside its documents.new* siblings (held from automation; update shortcut snapshot).
Shoot Mirage + Light (+ High contrast). Shared ui components only; before finishing run test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation.test.ts. On-screen checks in the background or on desktop 2-4 only.
