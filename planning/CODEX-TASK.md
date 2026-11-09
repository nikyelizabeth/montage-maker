# Task

Status: done
Model: sonnet
Id: FIX-raw-controls-allowlist
Release: 1.6.9
Lane: A
Size: small
Depends: none
Owns: the files the failing scan names (minimal change), test allowlist file for the controls scan (only if a raw control is genuinely justified), planning/reports/FIX-raw-controls-allowlist.md
Must-not-touch: visible design beyond swapping a raw control for the equivalent shared ui/ component, baselines

# Goal
Manager 2026-11-08 22:08: `npm test` on develop fails "controls: the scan counts raw controls outside ui/ and the committed allowlist is not exceeded" (seen in lane-b integration logs/laneb-check-20261108-220315.log, i.e. develop + lane-b). It appeared with the Browser work (3451yi). If the Browser review fix (3451yi1a/1b) already fixed it, verify with `npm test`, note it and set Status: done.
Otherwise: run the test, read which raw <button>/<input>/<select> elements outside src/renderer/src/ui/ exceed the allowlist, and replace each with the shared ui/ component (Button, Input, â€¦) with identical look and behaviour. Raise the allowlist only for a control that truly cannot use a shared component, with the reason in the report.
Also confirm "R5: the history setting says plainly when it is not encrypted" passes (it failed earlier on develop).

## Platform fit
- Reuses: ui/ Button/Input components
- Registers: none
- Specialised: none
- Tests: npm test (both tests above), typecheck, build; qa:ui only for the Browser rows if anything visible could shift (must be 0 diffs)
- New shared pattern?: no
- Workflow: Browser panels (no change)
- Priority tier: unchanged
- Map: none
- Deviations from the board: none
