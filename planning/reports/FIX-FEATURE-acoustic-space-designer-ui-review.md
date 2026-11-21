# FIX-FEATURE-acoustic-space-designer-ui-review

Agent: claude-opus
Result: done
Release: 1.6.12

## Journey status
Music Studio "make my mix sound like a real room": reverb → Measure a room… → Level check → Sweep → Result → Save space → picker shows "Test room". The harness passes end to end at 1366x768 and 1440x900. No journey stage regressed.

## What changed and why
The fixes cover the medium items from planning/reports/UIREVIEW-FEATURE-acoustic-space-designer-ui.md (#1, #2, #3, U2, U6) and the cheap low items (#5, #6, #8, U4, U8).

Touched modules: renderer ui (`src/renderer/src/components/music/fx/SpaceDesigner.tsx`, `spaceDesigner.css`), tests (`test/spaceDesigner.test.tsx`), help (`docs/help/music/acoustic-space-designer.md` + 4 images), and the harness check `planning/app/checks/space-designer.mjs` (it now records the dialog edges per step and requires them to be equal).

- **#1/#8 slider values:** each Result slider is a grid of label | slider | value with fixed label and value columns, and the value is left-aligned right after its own slider. The column gap went from space-7 to space-8. Done in `.space-grid .ui-slider`, scoped to the wizard; the shared Slider is unchanged.
- **#2 steady width:** the shared scrim centres its content and shrinks it to fit, so `size="L"` only capped the width. `.ui-dialog.space-designer` now sets `width: min(760px, 100vw − 2·space-6)`. Measured dialog edges: [303, 1063] in every step at 1366 and [340, 1100] at 1440.
- **#3/#6/#4 IR panel row:** `.fx-conv-row:has(> .fx-conv-ir)` now aligns to the top (it was `flex-end`). The IR source caption is left-aligned with the field-label size and colour. The rule lives in the owned `spaceDesigner.css` because `insertStrip.css` and `InsertEditor.tsx` are outside Owns. Import and Measure still wrap at 1366, as the task allows. There is no empty block above IR source any more; the space below it stays because the right side holds the picker and readout.
- **U2 footer:** every step uses the same order: [Back / Measure again] [Cancel | Cancel measuring] [primary]. Level: Cancel, Next. Sweep: Back, Cancel, Start measuring. While measuring: Back, Cancel measuring, Start measuring (disabled). Result: Measure again, Cancel, Save space.
- **U6 no silent loss:** on Result with an unsaved measurement, ×, Escape, backdrop and Cancel open "Discard this measurement?". It uses the shared Dialog (icon warn, size S) with **Keep editing** (autoFocus, Escape) and **Discard** (danger). The measurement is cleared only after Discard (the wizard unmounts, then `clearSpace`).
- **#5/U4 low:** the verdict is now an `fx-notice` status line with a state-colour left rule (success/warning/error tokens) and no field look. There is no trailing full stop. "Length (ms)" shows **All** at 0 (Slider `format`).
- **Comment rules:** the new comments explain why; none starts with a date or task id.

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `node --import ./test/ts-hooks.mjs --test test/spaceDesigner.test.tsx test/convIrPanel.test.tsx test/spaceSave.test.ts`: **tests 15, pass 15, fail 0**. Three of these tests are new:
  - wizard footer per step, including Cancel measuring, the verdict as a status, "Length (ms)" and aria-valuetext "All";
  - discard confirm: Cancel → Keep editing (focused by default) keeps the result and nothing is cleared in main; Escape asks, and Escape on the question keeps editing; × → Discard closes and clears once; focus returns to the opener;
  - keyboard: Tab order follows the visual order (level select, input select, Play test sweep, Cancel, × last); Escape on the Level step closes at once.
- `npm run build`: ok.
- Full `npm test` (CSS change rule): **tests 5410, pass 5402, fail 0, skipped 8**.

## In-app checks (U8 + checkpoint 8)
`planning/hw.ps1 check planning/app/checks/space-designer.mjs 1366x768` → `"pass": true`, axe `[]`, and edges are equal across level/sweep/result. The 1440x900 run also gives `"pass": true`, axe `[]`, and equal edges. Shots: `planning/app/shots/space-designer-{panel,level,verdict,sweep,result,saved}-<theme>-<size>.png` (7 themes; panel has 2).

Images I Read: result-mirage-1366, result-hardware-1440, saved-mirage-1366, saved-light-1440, panel-mirage-1366, verdict-light-1366, verdict-hc-1440.

## Before / after
| # | element | before (review shots) | after (new shots) | status |
|---|---|---|---|---|
| 1 | Result slider values at 1440 | "0" touched the next column's label ("0 Length…") | value sits ~10 px after its slider; ~70 px gap to the next label (result-hardware-1440) | fixed |
| 1 | at 1366 | ok | ok, same layout (result-mirage-1366) | fixed |
| 2 | wizard width | Level ≈240 px, Sweep ≈250, Result ≈750 | 760 px in every step; edges [303,1063] / [340,1100] | fixed |
| 3 | IR source with a saved space | ≈80 px empty block above IR source | IR source is at the top of the row, next to Import (saved-mirage-1366, saved-light-1440) | fixed |
| 6 | "IR source" label | centred, xs muted | left-aligned, same size/colour as "Saved space" | fixed |
| 4 | Import/Measure at 1366 | stacked | still stacked (allowed wrap); no empty block above | accepted |
| 5 | verdict | bordered box that looks like an input (grey in Light) | status line with a green left rule, readable in Light and HC | fixed |
| 8 | value chips | ≈70 px from the slider end | right after the slider | fixed |
| U2 | footer | secondary changed meaning each step | Cancel always present (Cancel measuring while measuring); extra secondary on its left | fixed |
| U4 | Length label | "Length (ms, 0 = all)" | "Length (ms)", value "All" | fixed |
| U6 | close with unsaved result | dropped silently | asks; Keep editing is the default | fixed (jsdom; no harness shot) |
| 7 | overview with the null tap | single spike | unchanged (synthetic data) | not in scope |

- No shot of the low-level verdict: the harness "room" (null device, 10 ms cable) always returns the same peak, so it cannot force it. The jsdom `verdictText` test covers the low wording.
- No harness shot of the discard confirm: the jsdom test covers it, so no extra harness step was added.

## Help
`docs/help/music/acoustic-space-designer.md`:
- the Length wording ("All" at 0);
- a paragraph on Cancel and Discard this measurement;
- alt text updated.

Images refreshed from the new shots (via `npm run help:shot`):
- level ← verdict-mirage-1366
- sweep ← sweep-mirage-1366
- result ← result-light-1366
- saved ← saved-mirage-1366

## Deviations / notes
- `docs/MAP.md`: `docs:map:check` reported the map as stale. The only differences are test-file counts from untracked or missing scratch files outside this task (`test/j2kProbe.scratch.test.ts`, `test/tmpMeasureFrameDrift.test.ts`, and `test/foundations` / `test/web` counts). My change adds no files, so MAP is not part of the commit. `git checkout -- docs/MAP.md` was refused, so the regenerated MAP is still in the working tree: **Manager: restore docs/MAP.md**, or the runner regenerates it.
- Dirty tree on entry: many tracked planning/ files (CODEX-LOG*, CODEX-TASK*, CURRENT-RULES, AGENT-PROMPT, other checks and shots, reports) and two untracked test scratch files. They were not touched and not committed.
- By the owner rule of 2026-11-13 03:33, no second UIREVIEW was queued: no blocking/major defect is left. Manager SIGNOFF is pending.

## Re-promotion note (2026-11-20, Agent: claude-opus)
Task re-promoted after completion. `git merge-base --is-ancestor f4dd56303 HEAD` succeeded (fix is on develop at 135a304e1). Re-ran the task tests: `node --import ./test/ts-hooks.mjs --test test/spaceDesigner.test.tsx test/convIrPanel.test.tsx test/spaceSave.test.ts` → tests 15, pass 15, fail 0. No code change. Result stays done.

## Follow-ups
None needed. Optional polish backlog: a harness hook to force a low or clipping verdict for shots.
