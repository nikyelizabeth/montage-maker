## STATE (updated 2026-11-15 by Claude)
Last commit: see CODEX-LOG line for FIX-R12b-input-presets-review
Done: cp1-cp7 (M1-M5, L1, shots)
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: FIX-R12b-input-presets-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-input-presets
Owns: src/renderer/src/components/music/MultiInputSetup.tsx, src/renderer/src/components/music/RecordInputs.tsx, src/renderer/src/store/inputPresets.ts, src/shared/music/inputPresets.ts, src/shared/commands.ts (one command entry only), src/renderer/src/styles.css (the `.multi-input-*` block only), docs/help/music/input-presets.md, test/inputPresets.test.ts, planning/reports/FIX-R12b-input-presets-review.md
Must-not-touch: native/, scripts/, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the medium findings of `planning/reports/UIREVIEW-R12b-input-presets.md` (Labs `labs.inputPresets` stays default off). Evidence shots: `planning/app/shots/uireview-r12b-*.png`; check: `planning/app/checks/uireview-r12b-input-presets.mjs` (run with `planning/hw.ps1 check`; one size per run, edit `R12B_SIZE` default).

## Checkpoints
1. M1 Colour column: the Select shows raw hex (`#e5484c`) and clips at 7rem. Show a colour swatch plus a short name (Red, Orange, Yellow, Green, ...) from `INPUT_ROW_COLORS`, no clipping at 100/150%. Done when: the check's `clipped` list stays empty and the shot shows swatch + name; `inputPresets.test.ts` covers the colour-name mapping.
2. M2 Monitor column: "Monitor off" is cut off in the Select ("Monitor of|"). Widen the column (or shorten labels to Off / Software) so full text shows at 1366x768. Done when: no `scrollWidth > clientWidth` on `[data-testid="multi-input-monitor"]` selects in the check.
3. M3 Pairing button shows the action ("Stereo" on a mono row) so the row state is unclear, and the last row has a disabled "Stereo" with no reason. Show state ("Mono" / "Stereo 1+2") plus a clear action (a toggle with pressed state, or label "Pair with next" / "Split"), and give the disabled last row a tooltip reason. Done when: test asserts state and action labels; shot shows both.
4. M4 Not in the command registry: register "Band setup..." in `src/shared/commands.ts` (Music studio scope, enabled only when Labs on and a device is open) so it appears in Ctrl K; Mixer button stays as the second access point. Done when: a registry test (existing commands test pattern) lists it and the Labs-off case hides it.
5. M5 Interface label reads `unknown` (raw id) in "Map up to 4 inputs on unknown". Use a friendly fallback ("this audio input") when the device name is unavailable. Also replace the long intro paragraph by a short one-line heading and move the rest behind the `?` popover/help link (CURRENT-RULES "Help text stays out of the way"). Done when: shot shows no long paragraph and no "unknown".
6. L1 (do if cheap): note says "Created 3 tracks" although existing tracks were renamed; say "Set up 3 tracks (renamed or created)". Help page: say Band setup is inside the mixer **Tools: recorder, ...** section and update the Pairing wording from checkpoint 3.
7. Re-shoot mirage/light/hc at 1440x900 and 1366x768, Read both images and write a short difference table in the report. Per the review-loop cap (CURRENT-RULES 2026-11-10 04:20), no further UIREVIEW task: leftover polish goes to queue-hold.

## Manager decisions (from the reviewer)
- Feature stays dark behind Labs; no concept board exists, so review used help page + owner UX philosophy.
- Pre-existing, NOT fixed here (separate task if wanted): the recorder strip reads `deviceInputs` only at mount, so opening a device after the mixer mounted leaves "No audio input is open" until the strip remounts (push events only arrive while recording).
- Band setup stays inside the collapsed mixer Tools section (tier Secondary); only the command registry entry is added for discoverability.
