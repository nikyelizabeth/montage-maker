## STATE (updated 2026-11-22 by claude)
Last commit: 93008b745 UIREVIEW-mixer-owner-pass: verdict FAIL (medium) (task commit follows)
Done: D1 docked tools cap, D2 floating panel fit, dock-row help line to InfoTip
Next action: none; review 1600c is queued
Failing: none
Files in progress (uncommitted): none after commit

# Task

Status: done
Model: opus
Id: FIX-mixer-owner-pass-review
Release: 1.8.4b
Lane: A
Model: opus
Size: small
Depends: UIREVIEW-mixer-owner-pass
Owns: src/renderer (Mixer and its tools panel only), planning/app/checks/mixer-owner-ui.mjs, planning/reports/FIX-mixer-owner-pass-review.md
Must-not-touch: native/, stable data, baselines (unless a signed deliberate change)

## Goal
Fix the medium differences from planning/reports/UIREVIEW-mixer-owner-pass.md:
1. D1: when the tools are docked, cap their height (about 35% of the page, internal scroll) so strips keep a full fader and the M/S/R + output row and the Master foot are visible at 1920x1080 and 1366x768 without clipping. Strips have priority.
2. D2: the floating "More tools" panel must not clip its columns: Speakers box (Solo mode Alt/AFL/PFL), Main trim readout and Cue mix row fully visible; wrap or widen the panel to fit its content (inside the work area).
3. Optional low: replace the "Tools: recorder, monitoring, ..." help line by the "?" popover pattern.

## Done when
Re-run the harness shots (Mirage, Light, High contrast; 1920x1080 and 1366x768; docked and floating), Read both the new shots and MixerV2.png, compare, list remaining differences. typecheck + qaUi/shortcut/automation/uiSecurity gate + full npm test (CSS change).
A new review `1600c-UIREVIEW-FIX-mixer-owner-pass-review.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md) must follow this one.
## Manager decisions
Mixer V3 redesign items stay out of scope; D3-D6 are accepted low.
