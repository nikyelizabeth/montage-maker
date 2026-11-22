## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-CF-conform-review)
Done: M1 (mismatch/empty/error shots; alert + plural fixed), M2 (Mirage/Light/HC x Quick/Advanced)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-CF-conform-review
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: UIREVIEW-CF-conform
Owns: ConformDialog renderer files from CF-conform; its harness check + shots
Must-not-touch: lane B help files; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; source media (use temp fixture copies)

## Goal
Fix M1-M2 in planning/reports/UIREVIEW-CF-conform.md (one FIX round; evidence-only, no product change unless a state is actually wrong):
1. M1: harness shots of the conform dialog for: mismatch reasons (at least one mismatched clip), empty (nothing matched, primary disabled), apply error (alert), protected project path/refusal. Read the crops; fix anything that is not honest.
2. M2: shoot Quick and Advanced in Mirage + Light (+ High contrast) at 1366x768.
Use shared ui components only; run test/ui/qaUi.test.ts before finishing. On-screen checks in the background or on desktop 2-4 only.
