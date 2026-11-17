Status: done
## STATE (updated 2026-11-16 by claude-opus)
Last commit: UIREVIEW-R12b-surround-panner review commit
Done: cp1 (harness all 7 themes + 150/200 %, keyboard/undo/locked probes, 9 findings in planning/reports/UIREVIEW-R12b-surround-panner.md); cp2 (queue/3713c1e-FIX-UIREVIEW-R12b-surround-panner.md, queue-hold/3713c1e2-POLISH-R12b-surround-panner.md)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none
# Task
Overlap-ok: yes (review only)
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-surround-panner
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-surround-lanes
Owns: planning/reports/UIREVIEW-R12b-surround-panner.md, planning/app/shots/uireview-r12b-surround-*
Must-not-touch: everything else (review only; findings go into ONE fix task file)
Patent: none known
Tests: in-app harness only (planning/app/checks/r12b-surround-pan.mjs, run via planning/hw.ps1 check after npm run build)

# Goal
One review round of the brand-new surround panner control (src/renderer/src/components/music/SurroundPanner.tsx, mounted in the track Inspector and the Song section's Master format menu) against docs/spec/ux-guidelines.md and the Mirage design standard: every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast), 100-200 % scale, keyboard-only use (Tab to the pad, arrows, Home), screen reader names (role=slider, aria-valuetext), one undo step per gesture, taskbar-safe at 1366x768. Read the R12b-surround-engine-ui and R12b-surround-lanes reports' self-review sections first.

## Checkpoints
1. Run the check, add the missing themes/scales, read every shot; table of findings (severity, where, fix). Done when the report lists all findings.
2. Put ALL findings into ONE fix task file (planning/queue/3713c1e-FIX-UIREVIEW-R12b-surround-panner.md, Status: ready); minor polish to queue-hold.

## Manager decisions
- Generic layout names only; no brand names.
