## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (1500b22a FIX IMG-retouch-review)
Done: checkpoints 1-4
Next action: none; 1500b22b-UIREVIEW-IMG-retouch is queued
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: 1500b22a-FIX-IMG-retouch-review
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: UIREVIEW-IMG-retouch
Owns: src/renderer/src/components/image/imageRetouchUi.tsx, the Image Studio tab-row component/CSS that lays out Crop/Adjust/Filter/Local/Retouch, planning/app/checks/image-retouch-ui.mjs, planning/reports/1500b22a-FIX-IMG-retouch-review.md
Must-not-touch: stable checkout/data, src/shared/imageRetouch.ts engine, IPC/preload, exposed-commands.json
Tests: npm run typecheck; relevant image test; image-retouch-ui harness via planning/hw.ps1 check
Patent: none

# Goal
Fix the medium findings from planning/reports/UIREVIEW-IMG-retouch.md.

# Checkpoints
1. Tab row fits the 300 px panel at 1366x768 and 1440x900 with five tabs (no clipping, no page horizontal scrollbar). Done when: re-shot, Read the image, "Retouch" fully visible.
2. Brush cursor: on hover show a ring sized from Size (and visibly softer for low Hardness) on the picture; the clone/heal source ring and in-progress stroke stay circular on non-square pictures (correct for aspect ratio, e.g. pixel-space SVG or radius scaled by width/height). Done when: harness shot with a non-square picture shows round ring; check asserts ring element exists.
3. Move the two permanent hint lines behind the existing "?" / tooltip pattern (hint only until first stroke is acceptable). Done when: no permanent paragraph in the tab.
4. Shots in Mirage, Light, High contrast at 1366x768; Read each.

# Manager decisions
- One fix round only; a new review `1500b22b-UIREVIEW-IMG-retouch` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md, Depends this task) must follow. Remaining differences go to queue-hold.
- Ctrl+Z for strokes is out of scope (Image Studio has no stack history).
