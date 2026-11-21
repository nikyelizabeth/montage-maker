## STATE (updated 2026-11-20T23:00 by claude-opus)
Last commit: c3d96e1db 1.6.22 UIREVIEW-LAY-pip: FAIL (3 medium evidence/usability gaps); FIX 0900b21a queued (Claude)
Done: cp4 (registry gap found), cp5 (clipping pre-existing)
Next action: 0900b21aa-FIX-LAY-pip-review-b after LAY-pip (lane-b b5aea4847) lands on develop
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-LAY-pip-review
Release: 1.6.22
Lane: A
Size: small
Depends: UIREVIEW-LAY-pip
Owns: planning/app/checks/lay-pip.mjs; planning/app/shots (lay-pip-*); docs/help/video (lay-pip images only); planning/reports/FIX-LAY-pip-review.md; src/renderer Inspector PiP fields and command registration only if the registry check below fails
Must-not-touch: stable checkout/data; runner/release scripts; unrelated Inspector sections
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/layers.test.ts; harness check via planning/hw.ps1
Patent: none

# Goal
Close the medium findings in planning/reports/UIREVIEW-LAY-pip.md. LAY-pip commits live on lane-b: check `git log develop..lane-b` first and continue from them.

# Checkpoints
1. Inspector PiP section (Advanced) shot at 1366x768: scrolled into view, size select open. Done when the PNG is Read and shows size S/M/L, Add corner, Side by side, Top/bottom.
2. Layers Place select shot showing the PiP S/M/L optgroups. Done when the PNG is Read.
3. Inspector PiP section in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast). Fix any unreadable/invisible control. Done when every PNG is Read.
4. Registry check: Inspector Add corner, Layers Place and any toolbar entry call ONE registry command; Ctrl K finds "Picture-in-picture". Record the undo label in the report. Fix the gap if one exists.
5. Confirm whether the clipped preview-toolbar right edge at 1366x768 is pre-existing (compare with a shot from before LAY-pip). Report only; do not fix unrelated layout.

# Manager decisions
- A new review `0900b21b-UIREVIEW-LAY-pip` must follow this fix (copy planning/templates/UIREVIEW-TEMPLATE.md). Review-loop cap: this is the one fix round.
