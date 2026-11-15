## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) FIX-FEATURE-acoustic-space-designer-ui-review: Measure a room wizard review fixes (Claude)
Done: 1, 2, 3, 4, 5, 6, 7, 8
Next action: none (task done; manager SIGNOFF)
Failing: none
Files in progress (uncommitted): docs/MAP.md (regenerated, not mine to commit; restore)

# Task

Status: done
Overlap-ok: yes (manager 2026-11-15)
Model: opus
Agents: claude-opus
Id: FIX-FEATURE-acoustic-space-designer-ui-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-FEATURE-acoustic-space-designer-ui
Owns: src/shared/music (spacePresets.ts, model ops for spaces), src/renderer/src/components/music/fx (ConvIrPanel + SpaceDesigner), src/renderer/src/store (spaceSave.ts), test/, docs/help/music, planning/app/checks, planning/reports
Must-not-touch: native/, src/main/automation/, src/shared/automation/, planning/reports/fidelity/SIGNOFF.md, any baseline
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/spaceDesigner.test.tsx test/convIrPanel.test.tsx test/spaceSave.test.ts (+ the full npm test before the last commit, CSS change rule 2026-11-10 00:50)

# Goal
Fix the medium differences found in planning/reports/UIREVIEW-FEATURE-acoustic-space-designer-ui.md for the Measure a room wizard and the convolution reverb IR panel. Do not add features. Keep the shared Dialog/Select/Slider/SegmentedControl/Button and the tokens.

## Platform fit
- Reuses: shared Dialog (size L), Button, Select, Slider, SegmentedControl, the fx-notice status style, tokens.
- Registers: nothing new (music.measureRoom already registered).
- Specialised: the space overview only.
- New shared pattern: none. If a "confirm discard" is needed, use the existing shared confirm dialog pattern.

## Checkpoints
1. **Result slider values (review #1, #8):** each value sits next to its own slider at 1366x768 AND 1440x900 (and does not touch the next column's label). For example, put label, slider and value in one grid row per control with a fixed value column. Done when: the result shots at both sizes, Read by you, show no value touching a neighbouring label.
2. **Steady wizard width (review #2):** the wizard keeps one width (Dialog L) through Level check, Sweep and Result, so the frame and footer buttons do not jump. Done when: level/sweep/result shots at 1366 show the same dialog left/right edges.
3. **IR panel row (review #3, #6, #4):** when a saved space exists, "IR source" + segmented control align to the top of their row with no empty block above. The "IR source" label is left-aligned like the other field labels. Import/Measure may wrap at 1366 but must not leave dead space. Done when: panel + saved shots at both sizes (mirage + light) show no empty block, Read and compared to the review images.
4. **Footer consistency (U2):** every step has the same secondary-action logic. A "Cancel" (close) is always there except while measuring, when it is "Cancel measuring". Back / Measure again sit as an extra secondary, left of Cancel. Done when: the jsdom test checks the footer buttons per step.
5. **No silent loss (U6):** closing (Ã— / Escape / Cancel) on the Result step with an unsaved measurement asks to discard (shared confirm pattern), "Keep editing" is the default focus, and the result is cleared only after "Discard". Done when: the jsdom test covers both choices.
6. **Low items if cheap (review #5, U4):** show the verdict as a status (`fx-notice`-style with a state colour, not an input look, readable in Light). Label "Length (ms)" with a value of "All" at 0. Drop the trailing full stop in the verdict. Shoot one low-level verdict state if the harness can force it.
7. **Keyboard check (U8):** confirm in the harness or jsdom that Tab order follows the visual order, Escape closes (through checkpoint 5 on Result), and focus returns to "Measure a roomâ€¦". Record the result.
8. Re-shoot `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/space-designer.mjs` at 1366x768 and 1440x900 (7 themes). Read the new images, add a before/after table to planning/reports/FIX-FEATURE-acoustic-space-designer-ui-review.md, and update the help shots in docs/help/music/images if they changed.

A second UIREVIEW follows ONLY for blocking/major defects (owner 2026-11-13 03:33); minor polish goes to the queue-hold polish backlog.

## Manager decisions (keep them)
- The wizard is a shared Dialog portalled to the body above the effects dialog. Save points the reverb whose panel opened it at the new space (one undo step "Save space").
- music.measureRoom stays held from the automation API (plays sound + records the microphone).
- The null test device with a 10 ms simulated cable is the harness "room". Real-room hardware runs are optional ("hardware unverified").
- Reviewer decision: "Measure a roomâ€¦" stays a secondary button next to Import (correct priority tier). Do not promote or move it into a menu.
