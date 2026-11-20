## STATE (updated 2026-11-20 by claude-opus)
Last commit: 1d55be300 UX-convolution-reverb-own-ir-editor-hints: stale re-promotion closed
Done: cp1-cp7 (already shipped 2026-11-14 in d485433cd + e8b0a0254; stale re-promotion closed)
Next action: none; task done
Failing: none (insertEditor + convIrPanel 20/20 re-run 2026-11-20)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-FEATURE-convolution-reverb-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-FEATURE-convolution-reverb
Owns: src/renderer/src/components/music/fx/ConvIrPanel.tsx, src/renderer/src/components/music/fx/InsertEditor.tsx (layout/labels of the convolution editor only), src/renderer/src/components/music/ProModifiedHint.tsx, src/renderer/src/components/music/insertStrip.css, src/renderer/src/components/music/fx/FxVisual.tsx (label precision only), test/insertEditor.test.tsx, test/convIrPanel.test.tsx, planning/app/checks/conv-ir-import.mjs, planning/app/shots/conv-ir-*, docs/help/music/effects.md, docs/help/music/images (refreshed shots via npm run help:shot), planning/reports/FIX-FEATURE-convolution-reverb-review.md
Must-not-touch: native/, src/shared/audioInserts.ts param ranges/defaults (display only), project format, planning/reports/fidelity/SIGNOFF.md, any baseline
Patent: none known

# Goal
Fix the medium differences from planning/reports/UIREVIEW-FEATURE-convolution-reverb.md in the convolution reverb editor (Effects on <track>, Music Studio). Review-loop cap: this is the one fix round. Leftover low items go to queue-hold polish, never to a second review.

# Checkpoints
1. **Banner â†’ compact indicator.** `ProModifiedHint`: replace the 3-line paragraph with a one-line "â— Custom settings" indicator plus a "?"/tooltip carrying the Ctrl K hint. Inside the open editor it must not tell the user to "open this editor". Keep the indicator (custom values stay visible; never hide data). Done when: insertEditor/strip tests pass and the harness shot shows at most one line.
2. **Fallback space dropdown not clipped.** The selected built-in space name shows in full at 1366x768 and 1440x900 (widen or span the label column; tokens only). Done when: shot shows the full name (e.g. "Studio room").
3. **Cut filters show "Off" at 0.** Low cut / High cut readouts show "Off" when the value is 0 (display only; param values, automation and project data unchanged). Done when: a jsdom test asserts "Off" at 0 and "200 Hz" at 200.
4. **IR source next to Import.** Move the IR source Built-in / Own file control out of the knob grid to the row with the Import button (order: IR source â†’ Import impulse responseâ€¦ â†’ readout/fallback/refusal), above the knobs. Done when: shot shows that order, and a Tab walk reaches IR source â†’ Import â†’ first knob in that order (harness assert or jsdom focus-order test).
5. **Low items if cheap:** decay label length with 2 decimals, the same as the readout (`1.50 s`); first-row grid alignment.
6. **Evidence:** re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/conv-ir-import.mjs <size>` at 1366x768 and 1440x900 (all 7 themes are shot by the check). Read the new shots and MixerV2.png. Write the element | before | after table in the report. Run the a11y check if the harness has one (zero critical). Refresh the help shot in docs/help/music/effects.md via `npm run help:shot`.
7. typecheck + touched tests; full `npm test` + `npm run build` before the last commit (CSS change rule). Commit with `(<Agent>)`; set Status done. No new UIREVIEW (cap).

# Manager decisions (already made by the reviewer)
- No dedicated board: target = MixerV2.png styling + ux-guidelines + owner help-text rule (2026-11-08 02:29).
- "Off" at 0 Hz is display only. The engine already treats 0 as off.
- ProModifiedHint is shared: the change applies to every effect editor. That is intended (the same rule violation exists everywhere), and the indicator stays.
- Keyboard/a11y were untested in the review and are covered by checkpoint 4/6.
