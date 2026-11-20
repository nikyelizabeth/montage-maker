## STATE (updated 2026-11-20 by claude-opus)
Last commit: f4dd56303 FIX-FEATURE-acoustic-space-designer-ui-review (fix round already shipped)
Done: stale re-promotion closed; review 221aec299 and fix f4dd56303 already on develop
Next action: none, task done (manager writes the SIGNOFF line)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FEATURE-acoustic-space-designer-ui
Release: 1.6.12
Lane: A
Size: small
Depends: FEATURE-acoustic-space-designer-ui
Owns: planning/reports/UIREVIEW-FEATURE-acoustic-space-designer-ui.md, planning/reports/fidelity (review images only), planning/app/checks/space-designer.mjs (extra review shots only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screens: the convolution reverb's IR panel in "Effects on <track>" (Import impulse responseâ€¦ / Measure a roomâ€¦ / Saved space picker / readout) and the new "Measure a room" wizard (shared Dialog, steps Level check â†’ Sweep â†’ Result).
Targets: there is no concept board for this dialog. Judge it against docs/spec/ux-guidelines.md, the shared Dialog/Select/Slider/SegmentedControl look in the other music dialogs (e.g. Band setup, Export mix), and the existing convolution reverb editor (planning/app/shots/conv-ir-*.png, reviewed in FIX-FEATURE-convolution-reverb-review).
Evidence: planning/app/shots/space-designer-{panel,level,verdict,sweep,result,saved}-<theme>-{1366x768,1440x900}.png (7 themes: mirage, light, studio, hardware, gray, pink, hc) and the report planning/reports/FEATURE-acoustic-space-designer-ui.md. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/space-designer.mjs 1366x768` (after `npm run build`) if something is missing.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond the look, judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; priority tier (is Measure a roomâ€¦ right as a secondary button next to Import?); unclear labels (Test level dBFS, Length "0 = all", verdict wording); actions not in the command registry or Ctrl K (music.measureRoom); next step obvious in each wizard step (Next disabled until a usable level); clutter vs wasted space in the IR panel at 1366x768 (buttons wrap to two lines); keyboard/focus (Tab order in the wizard, Escape, focus return to "Measure a roomâ€¦" and its tooltip); all-themes readability (verdict box border colours, overview bars, slider value text).

## Checkpoints
1. Read EVERY app shot listed above yourself (Read the images; do not rely on the builder's report). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, "Music Video" naming, help text out of the way: no long hint lines in the working UI, tokens/typography, taskbar-safe dialog).
2. Write planning/reports/UIREVIEW-FEATURE-acoustic-space-designer-ui.md: verdict PASS or FAIL, then a table: element | expected (guideline / sibling dialog) | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling or usability; low = pixel-level). List MISSING items with their stated reason separately (Not done list in the builder's report: imported-IR editing, stereo spaces, hardware room run).
3. If any high or medium difference: write ONE fix task `planning/queue/3705c1a-FIX-FEATURE-acoustic-space-designer-ui-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from FEATURE-acoustic-space-designer-ui: src/shared/music (spacePresets.ts, model ops for spaces), src/renderer/src/components/music/fx (ConvIrPanel + SpaceDesigner), src/renderer/src/store (spaceSave.ts), test/, docs/help/music, planning/app/checks, planning/reports; Depends: UIREVIEW-FEATURE-acoustic-space-designer-ui) listing every difference, the done-when (re-shoot + Read the images + compare), and that a second review only follows for blocking/major defects (owner 2026-11-13 03:33). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from the builder, keep them)
- The wizard is a shared Dialog portalled to the body above the effects dialog; Save points the reverb whose panel opened it at the new space (one undo step "Save space").
- music.measureRoom is held from the automation API (plays sound and records the microphone), like record/device setup.
- The null test device with a 10 ms simulated cable is the harness "room"; real-room hardware runs are optional ("hardware unverified").
