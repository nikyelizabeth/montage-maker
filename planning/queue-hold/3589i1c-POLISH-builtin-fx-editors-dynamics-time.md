# Task

Status: queued
Model: opus
Agents: claude-opus
Id: POLISH-builtin-fx-editors-dynamics-time
Release: visual polish v5 (backlog)
Lane: A
Size: small
Depends: none
Owns: src/renderer/src/components/music/fx/InsertEditor.tsx, src/renderer/src/components/music/fx/FxVisual.tsx, src/renderer/src/components/music/insertStrip.css, test/insertEditor.test.tsx, planning/app/checks/fx-editors-dyn-time.mjs, planning/app/shots/fx-dyn-time-*, docs/help/music/effects.md (+ images), planning/reports/POLISH-builtin-fx-editors-dynamics-time.md
Must-not-touch: src/shared/audioInserts.ts parameter tables, native/, project format, any baseline without a stated cause

# Goal
Visual polish v5 backlog from the last review round planning/reports/UIREVIEW-UI-builtin-fx-editors-dynamics-time-fix.md (PASS of the fix round; review-loop cap reached, so this is NOT a fix-round task). Screen: built-in effect editors in "Effects on <track>" (compressor, gate, limiter, delay, chorus, flanger, reverb, saturation, utility).
Targets: no board for effect editors: planning/designs/concept/MixerV2.png styling + docs/spec/ux-guidelines.md (inactive controls look inactive; one-line labels; look-alike controls in the same place) + consistency with the 3589h generic/EQ editors.

## Items (from the review)
| # | item | rule to match | severity |
|---|---|---|---|
| N1 | Chorus/flanger "Rate sync" switch is far from Rate and Note value and in a different place in each editor | delay grouping: sync switch directly before Note value + readout; same position in look-alike editors | medium |
| N2 | Note value select looks active while sync is OFF (InsertEditor.tsx:334 only marks the free knob inactive) | mirror of M2: mark Note value `data-inactive` + tooltip "Used only while Tempo/Rate sync is on", still a Tab stop | medium |
| L-a | "Tempo sync" (delay), "Rate sync" (flanger), "Auto gain" (saturation) labels wrap to 2 lines | one-line switch labels (as utility, chorus) | low |
| L-b | Utility DC filter alone on a second switch row at 510 px | one switch row if it fits, else a balanced wrap | low |
| L-c | "dB"/"dBTP" and "GR –" float right of the curve's bottom corner | attach to the plot (inside or directly under) | low |
| L-d | Gate Look-ahead select squeezed between knobs, label left-aligned above | grid cell like its neighbours (centred label, aligned baseline) | low |
| L-e | Reverb "RT60 2.00 s" in a display font; Decay knob "2 s" | shared value font; same precision as the knob | low |
| L-f | Inactive knob at opacity 0.45 is dim in High contrast | higher opacity in HC (still visibly inactive) | low |
| L-g | Dynamics/reverb body scrolls at 1366x768 | optional: tighter vertical spacing so the editor fits without scroll | low |

## Checkpoints
1. N1 + N2 (+ test in test/insertEditor.test.tsx: Note value has data-inactive when sync off, none when on; sync switch adjacent to Note value in delay/chorus/flanger). Done when: `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx` passes and `npm run typecheck` is clean.
2. L-a … L-f layout/text polish. Done when: insertEditor tests pass; harness records one-line switch labels and `clipped: 0`.
3. Re-shoot with `planning/hw.ps1 check planning/app/checks/fx-editors-dyn-time.mjs` (7 themes x 1366x768 + 1440x900), read Mirage/Light/HC shots of chorus, flanger, delay, gate, reverb, saturation, utility; difference table in the report; update docs/help/music/effects.md images if they changed. Done when: report committed, full `npm test` + `npm run build` green before the last commit.

## Manager decisions (already made)
- Review-loop cap reached: no further UIREVIEW/FIX round for this screen; the manager signs off after this polish.
- Builder decisions stay: synced Time/Rate stays focusable and editable (dimmed + tooltip, not aria-disabled); limiter pills "Sample" / "True peak"; reverb cuts Off below 20 Hz / 1000 Hz (renderer only); utility switches may wrap in the 510 px editor.
- Reviewer decision: the same "inactive but still editable" treatment applies to Note value while sync is off (never aria-disabled; it must stay settable for when sync is turned on).
- Renderer-only: no audioInserts.ts or native change.
