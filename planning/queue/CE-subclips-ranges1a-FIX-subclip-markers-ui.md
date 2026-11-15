# Task

Status: queued
Model: opus
Id: CE-subclips-ranges1a-FIX-subclip-markers-ui
Release: 1.6.18
Lane: A
Size: small
Depends: CE-subclips-ranges
Overlap-ok: yes
Owns: src/renderer/src/components/MarkersPanel.tsx, src/renderer/src/components/MediaLibrary.tsx, src/shared/commands.ts, planning/app/checks/CE-subclips-ranges.mjs, docs/help/video/subclips-and-chapters.md, planning/reports/CE-subclips-ranges1a-FIX-subclip-markers-ui.md
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix the medium findings from planning/reports/UIREVIEW-CE-subclips-ranges.md. The feature code is on lane-b (`5bd83a9e9`) and may need to be on develop first (check `git log develop..lane-b`).

## Checkpoints
1. Unstyled buttons: Set In, Set Out and Range from I/O use the shared `Button` (variant as for "+ At playhead"). The clear control gets a visible label or tooltip ("Clear In/Out") and an aria-label. Done when the Mirage and Light shots show all four with button chrome.
2. I/O readout: the panel shows the stored In and Out times, or "not set". Range from I/O is disabled until both are set, with a tooltip saying why. Done when a seeded shot shows the times and a test or harness assertion covers the disabled state.
3. Ctrl K: register "Create subclip from In/Out", "Set In (program)", "Set Out (program)", "Range from I/O" and "Copy YouTube chapters" in `src/shared/commands.ts`. The panel and menu call the same implementation. Done when the commands/keymap/snapshot tests plus `npm run ui:inventory` are green.
4. Evidence: seed a subclip in the harness and re-shoot the library showing the Subclips badge, child row, Add and x. Dismiss the tooltip so the "Create subclip from In/Out" menu item is visible. Shoot Mirage, Light and High contrast. Done when the shots are Read and a difference table is in the report.
5. Polish: move "Also written as chapters when you export" behind a "?" popover or tooltip, and keep the footer buttons on tidy rows at 1366. Done when the shot shows no wrapped orphan.
6. Keyboard walk (Tab order through the Markers panel and Esc to close). Report it. Only run the checks that matter, then update the help images (`npm run help:shot`).

## Manager decisions
- Size small UI task: self-review in the report, no further UIREVIEW (owner rule 2026-11-13 03:33).
- The Ctrl K gap is a registry-compliance defect, so it is fixed here, not deferred.
