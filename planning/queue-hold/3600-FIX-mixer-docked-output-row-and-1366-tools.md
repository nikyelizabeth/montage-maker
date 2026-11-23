# Task

Status: queued
Model: opus
Id: FIX-mixer-docked-output-row-and-1366-tools
Release: 1.8.4b
Lane: A
Size: small
Depends: UIREVIEW-FIX-mixer-owner-pass-review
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
