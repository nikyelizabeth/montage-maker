# Task

Status: done
Id: FIX-CA-podcast-review
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: UIREVIEW-CA-podcast
Owns: podcast panel renderer files from CA-podcast; its harness check + shots
Must-not-touch: lane B help files; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; source media (temp fixture copies only)

## Goal
Fix the medium findings in planning/reports/UIREVIEW-CA-podcast.md (one FIX round):
1. M1: replace the always-visible levels/preset paragraph with a short hint or "?" popover (owner rule: no always-on explanation paragraphs).
2. M2: at 1280x800 keep Apply chapters / Add line at playhead reachable while Speakers + Levels are open (reflow, collapse or sticky footer); shoot it.
3. Shoot Mirage + Light (+ High contrast).
Use shared ui components only; run test/ui/qaUi.test.ts before finishing. On-screen checks in the background or on desktop 2-4 only. Relevant tests mid-task; typecheck at the end.
