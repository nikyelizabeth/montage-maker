## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-jl-dragb)
Done: cp1 check passes, cp2 shots read + help sentence, cp3 commit
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: TL-jl-dragb
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: TL-jl-drag
Owns: planning/app/checks/TL-jl-drag.mjs; planning/app/shots/ce-jl-drag-*; docs/help/video J/L page text (only the "drag not built" sentence); planning/reports/TL-jl-dragb.md
Must-not-touch: src/ unless the check finds a bug; runner; stable data
Tests: npm run typecheck; test/jl.test.ts; hw.ps1 check planning/app/checks/TL-jl-drag.mjs
Patent: none

# Goal
Prove the J/L edge drag from TL-jl-drag in the real app.

# Checkpoints
1. Write the check from planning/app/checks/CE-jl-cuts.mjs: select clip 2, read the timeline scroller geometry, dispatch pointer events on the bottom band at the sound's end edge, drag +60 px, assert `audioOut` grew and `duration` is unchanged, one `__mmTrim.undo()` restores it. Done when PASS output quoted.
2. Shoot Mirage + Light at 1366x768 (`ce-jl-drag-*`), Read them, fix the help sentence. Done when shots read.
3. Commit with HANDOFF/CHECKLIST note.

# Manager decisions
- Handles show only for selected or already-cut clips; no snapping in v1.
