## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-mixer-docked-output-row-and-1366-tools)
Done: D1 output row, D2 1366 fit, D3 float height/width; typecheck, gate 113/113, npm test 7253 pass 0 fail
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Id: FIX-mixer-docked-output-row-and-1366-tools
Release: 1.8.4b
Lane: A
Size: small
Depends: none
Owns: src/renderer (mixer strip + docked tools CSS), planning/reports/FIX-mixer-docked-output-row-and-1366-tools.md
Must-not-touch: native/, stable data

## Goal
From planning/reports/UIREVIEW-FIX-mixer-owner-pass-review.md (D1-D3):
1. D1: when tools are docked, the strip output row ("Master" / "-> bus") must stay visible below M/S/R at 1920x1080 and 1366x768. The strip must not clip it.
2. D2: at 1366x768 docked, make the tools area visible without scrolling the page (reduce the strip share a little rather than hiding tools), and keep LUFS "Measure" visible.
3. D3: the floating panel opens tall enough to show Solo mode (In place / AFL / PFL).
Done when: re-shoot the docked and undocked views in Mirage, Light and HC at both sizes, Read both images and compare. Run the qaUi gate (AGENT-PROMPT item 8) and the mixer tests.

## Manager decisions
Mixer V3 redesign items stay out of scope. No further UIREVIEW is queued automatically (review-loop cap).

## Manager (2026-11-22 23:07)
Promoted into 1.8.5 (owner reported mixer layout problems; the clipped strip output row is a visible regression). Review-loop cap reached: no separate UIREVIEW; self-review with harness shots docked+undocked, Mirage/Light/HC, 1920x1080 + 1366x768, Read every shot; done when the output row ("Master" / "-> bus") shows on every docked strip at both sizes, the tools area is reachable at 1366 without hiding the strips (collapsed Tools row visible above the fold is fine), and the floating panel opens tall enough to show Solo mode + Meters.
