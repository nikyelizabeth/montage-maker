# Task

Status: done
Id: FIX-CA-take-stacks-review
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: UIREVIEW-CA-take-stacks
Owns: take-stacks renderer files from CA-take-stacks-ui; its harness check + shots
Must-not-touch: lane B help files; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; source media (temp fixture copies only)

## Goal
Fix the medium findings in planning/reports/UIREVIEW-CA-take-stacks.md (one FIX round):
1. M1: after Stack, Confirm take and the "Originals stay in the library" line must be visible without hunting at 1280x800 (reflow/sticky footer); shoot it.
2. M2: shots of empty, split-refuse and protected states; never imply originals are deleted.
3. Shoot Mirage + Light (+ High contrast).
Use shared ui components only; run test/ui/qaUi.test.ts before finishing. On-screen checks in the background or on desktop 2-4 only. Relevant tests mid-task; typecheck at the end.
