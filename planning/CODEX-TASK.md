## STATE (updated 2026-11-13 by claude-opus)
Last commit: (this commit) cp1 harness check fx-editors-dyn-time.mjs + reverb RT60 label fix (Claude)
Done: cp1 (deps met: MX5c af116c4c mounted InsertStrip, cp3 done db424ec0)
Next action: cp2 help page docs/help/music/effects.md (dynamics/time section, shots via npm run help:shot, tutorial step "Glue a drum bus and limit the master").
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UI-builtin-fx-editors-dynamics-time-cp4
Release: 1.6.11
Lane: A
Size: small
Depends: MX5c-strip-insert-send-slots-ui, UI-builtin-fx-editors-cp3
Owns: src/renderer/src/components/music/fx/, src/renderer/src/components/music/insertStrip.css, planning/app/checks/ (new check), docs/help/ (music effects page + images), docs/DAW-FEATURE-MATRIX.md (row E only), test/, test/fixtures/ui-feature-inventory.json (regenerated)
Must-not-touch: native/, src/shared/audioInserts.ts parameter tables, Mixer strip layout (MX5c owns it)
Tests: typecheck; insertEditor + dynamicsCurve tests; one harness check (desktop mode); full npm test + build before the last commit (CSS change)

## Goal
Finish UI-builtin-fx-editors-dynamics-time (parent, cp1-cp3 done in 88eb4e77): the visual check, help and matrix once the insert strip is actually mounted on the mixer strip (MX5c + UI-builtin-fx-editors-cp3).

## Platform fit
Reuses InsertStrip/InsertEditor/FxVisual, design-system Knob/SegmentedControl/Switch/Select, tokens only. Registers nothing new (editors live in the strip). Specialised: none. New shared pattern?: no.

## Checkpoints
1. Harness: open compressor, limiter (true peak), delay (synced), reverb (decay 2 s), utility on a mixer strip; shots in all 7 themes at 1366x768 and 1440x900 (MM_TEST_WINDOW_MODE=desktop) + keyboard walk (Tab reaches every knob, segmented control and switch; Left/Right on segmented). Done when the check passes and the shots are under planning/app/shots/ with a self-check table in the report (no board: MixerV2.png styling).
2. Help: docs/help music effects page extended with the dynamics curve / GR meter / synced time / decay / switches, real shots (npm run help:shot), truthful tutorial step "Glue a drum bus and limit the master". Done when the page links resolve and the shots exist.
3. DAW-FEATURE-MATRIX row E "Built-in effects": what is now usable. Status done; queue the UIREVIEW (3499ui1-UIREVIEW-...) only if this task is judged medium (owner 03:33 rule: Size small = self-review).

## Manager decisions (already made by claude-opus, 2026-11-13)
- Live gain reduction: the engine computes Meter.grDb (Dsp.h) but no status message carries it to the renderer and native/ is out of scope for these UI tasks. FxVisual takes an optional `grDb` and shows an honest empty state ("â€“", "No live gain-reduction reading"). Wiring grDb through the audio-service status (native + main + preload) is a separate lane A native task; propose it in the report, do not fake a value.
- Choice rendering (shared fix in insertEditorModel.choiceKind): Off/On (and Off/Tempo) pairs are Switches, up to 4 named options a SegmentedControl, longer lists (EQ shapes/slopes, note values, look-ahead) stay Select. EQ editors unchanged.
- Synced readout uses the tempo event in force at the playhead (a ramp shows its start BPM) and names the BPM it used.
- Utility labels stay as in audioInserts.ts ("Invert left"/"Invert right"); the mixer strip has one track-level "Invert polarity" button, a different control.
- Reverb decay below 0.2 s draws nothing and says "Tail length follows Size" (the engine has no fixed RT60 then).

## Commit rule
One commit per checkpoint, subject ends with (Claude); STATE in CODEX-TASK.md updated before each commit.


## Runner 2026-11-13T10:58:15: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 2026-11-13 11:15: re-queued right after MX5c (InsertStrip mount) so the harness shots can run.
