## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-TL-retime-ui-review)
Done: M1 unit row, M2 sticky Apply footer + shorter graph; typecheck, speedRampMath test, tl-retime-ui harness pass
Next action: UIREVIEW re-review should scroll ramp-key-fields into view and re-shoot Mirage/Light/HC 1366 + Mirage 1440
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-TL-retime-ui-review
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: UIREVIEW-TL-retime-ui
Owns: src/renderer/src/components/ClipInspector.tsx (Speed/ramp section); src/renderer/src/components/SpeedRampEditor.tsx; src/renderer/src/components/speedRampMath.ts; related styles; planning/app/checks/tl-retime-ui.mjs; shots planning/app/shots/tl-retime-*
Must-not-touch: lane B help pages; TimelineView JL drag; multicam; docs/automation/exposed-commands.json; stable data; runner scripts

## Goal
Fix the two medium findings in planning/reports/UIREVIEW-TL-retime-ui.md (one FIX round only).
1. M1: keep the "s" / "x" unit labels on the same row as their number fields at 1366x768 in every theme.
2. M2: shorten or reflow the Speed curve block so presets + graph + key row + consequence line + Apply fit at 1366x768 without losing the graph (or the default scroll lands on Apply + outcome with the graph still readable).
3. Cheap lows from the review only if they touch the same lines.

## Checks
- Run on-screen checks in the background or on desktop 2-4, never on the owner's desktop.
- Re-shoot Mirage + Light + High contrast at 1366x768 and Mirage at 1440x900; Read the crops.
- npm run typecheck; node --import ./test/ts-hooks.mjs --test test/speedRampMath.test.ts; node planning/app/checks/tl-retime-ui.mjs.
