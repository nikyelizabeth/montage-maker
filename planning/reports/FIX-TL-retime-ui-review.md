# FIX-TL-retime-ui-review

Agent: claude
Result: partial

## What changed (src/renderer/src/components/SpeedRampEditor.tsx only)
- M1: Key time / speed fields no longer use the shared two-column `.field` grid (it pushed the `s` / `×` unit onto a second row). They are now one nowrap flex row with the number and unit side by side.
- M2: graph height 110 → 84 (viewBox), and the consequence line + Apply / Remove ramp sit in a sticky footer (`position: sticky; bottom: 0`) so they stay visible while the graph and key fields scroll.

## Checks (real output)
- `npm run typecheck`: clean.
- `test/speedRampMath.test.ts`: 5 pass, 0 fail.
- `npm run build`: ok.
- `hw.ps1 check planning/app/checks/tl-retime-ui.mjs`: all PASS, "tl-retime-ui ok".

## Images Read
- `planning/app/shots/tl-retime-draft-mirage-1366x768.png`: sticky footer with the outcome line, Apply and Remove ramp is visible at the bottom of the Properties panel.
- `planning/app/shots/tl-retime-draft-light-1366x768.png`: the editor is scrolled out of view in this shot, so it shows nothing about the fix.

## Not verified (honest gaps)
- M1 was NOT confirmed visually: the key time / speed row is not in any shot I Read (the harness scroll position lands on the footer, not on the row).
- Not re-shot: High contrast 1366x768 and Mirage 1440x900. Light was shot, but without the editor in view.
- Follow-up: have the harness scroll `ramp-key-fields` into view before the shots, then re-shoot Mirage, Light and HC at 1366 and Mirage at 1440. That is the UIREVIEW re-review's job (UIREVIEW-TL-retime-ui-fix).

## Manager: delete
None.
