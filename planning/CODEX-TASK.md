## STATE (updated 2026-11-13 by claude-opus)
Last commit: 2fb0f06d cp1 generic editor; cp2 commit follows (EQ curve)
Done: cp1 (fx/InsertEditor.tsx + fx/insertEditorModel.ts + fx/insertLanes.ts, InsertStrip docks it), cp2 (src/shared/music/eqCurve.ts same design as BuiltinEq.h, fx/EqCurve.tsx nodes + HP/LP handles; eqCurve 3/3, insertEditor 8/8)
Next action: cp3: mount point, harness shots (7 themes x 1366x768/1440x900), help page + tutorial, commands, report. NOTE: InsertStrip is not mounted anywhere (hidden in 1.6.6 commit 7b1ea7f6; Mixer.tsx must-not-touch) -> cp3 must decide the mount point (safest: built-in section in the chip-opened Plugins dialog) before harness shots.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UI-builtin-fx-editors
Release: 1.6.11
Lane: A
Size: medium
Depends: MX5c-strip-insert-send-slots-ui, NATIVE-builtin-fx-parametric-eq, FEATURE-builtin-fx-automation-presets
Owns: src/renderer/src/components/music/InsertStrip.tsx, src/renderer/src/components/music/insertStrip.css, src/renderer/src/components/music/fx/ (new: generic + EQ editor), src/shared/music/eqCurve.ts (new pure helper), src/shared/commands.ts (new command entries only), src/shared/plugins/editorWindows.ts (built-in editor keys only), test/, docs/help/ (music effects page + images), test/fixtures/ui-feature-inventory.json (regenerated)
Must-not-touch: native/, src/shared/audioInserts.ts parameter tables (labels/units come from there), Mixer strip layout (MX5c), plugin editor native windows
Tests: typecheck; insert/editor render tests + eqCurve test; harness check (planning/hw.ps1 check â€¦); full npm test + build before the last commit (CSS change: full npm test is mandatory)

## Goal
Part 1 of the built-in effect editors: a generic editor for every built-in type and a real EQ editor, opened from the insert chips / InsertStrip (MX5c). Part 2 (dynamics, time, modulation, saturation, utility visualisations) is 3589i.

## Platform fit
- Reuses: InsertStrip (DAW-C8) as the docked editor surface; design-system knobs/sliders/segmented controls/meters (docs/design-system/); DAW-E5 `EditorWindows` registry (`src/shared/plugins/editorWindows.ts`) for editor key, open/park state and per-project placement â€” no new window type.
- Registers: commands in src/shared/commands.ts ("Open effect editor", "Bypass effect", "Save effect presetâ€¦", "Compare A/B"), Ctrl K + Edit > Mixer menu entries; inventory rows via `npm run ui:inventory`.
- Specialised: EQ curve is music-only.
- Tests: render tests per type (parameters from the shared table, one undo step per drag end); harness shots 1366x768 + 1440x900 in all 7 themes; keyboard (Tab/arrows/PageUp/PageDown/Home/End); 100/150% scale.
- New shared pattern?: no â€” if the curve/node control must become shared, add it to the library first (docs/design-system) and record it.
- Workflow: Mix view -> click insert chip -> editor docks -> adjust -> A/B -> save preset -> "Show automation lane".
- Priority tier: chain/bypass Primary; parameters Secondary; presets/A-B Secondary; automation Advanced (context menu).
- Map: commands + inventory rows listed in the report.
- Deviations from the board: no board exists for effect editors; follow MixerV2 styling + docs/spec/ux-guidelines.md; record placement in planning/design/DESIGN-DECISIONS.md.

## Checkpoints
1. Generic editor: every built-in type gets an editor generated from `INSERT_PARAMS` (labels, units, ranges, log mapping for Hz/ms), with bypass, dry/wet, preset menu (factory + user from 3589g), A/B compare, reset; each parameter's context menu has "Show automation lane" (3589g). Done when: render tests open each type and change one parameter with exactly one undo step.
2. EQ editor: response curve from a pure TS helper `eqCurve.ts` using the same RBJ formulas (test: within Â±0.1 dB of the native fixture values from 3589c), draggable band nodes (drag = freq/gain, wheel or Alt-drag = Q, keyboard equivalents), band on/off + shape, HP/LP handles. Spectrum overlay ONLY if the engine already provides one; never a fake spectrum.
3. Harness shots (EQ editor + generic compressor editor) in all 7 themes at 1366x768 and 1440x900, keyboard walk, taskbar-safe popovers. Help page docs/help/ (music effects) with real shots via `npm run help:shot`, truthful tutorial step "Add an EQ to a vocal". Report with the self-check table (no board: compare with MixerV2.png styling). The review 3589h1 is already queued. Status: done.

## Rules
Help text stays out of the way (no hint paragraphs; "?" popovers). Honest UI: no control that does nothing. All-themes gate applies.

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- Built-in editors are React UI docked in InsertStrip; the DAW-E5 registry is reused only for keys/placement. A detached built-in editor window would be a new window type (architecture) and is NOT in scope.


## Runner 2026-11-12T22:03:47: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 03:58
BUILTIN-FX-FORMAT.md is now Approved: yes (planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md, read the manager notes). Dependencies run in this order: 3499uc EQ -> ud dynamics -> ue delay/reverb/chorus -> uf saturation/utility -> ug automation+presets -> uh editors -> uh1 review -> ui editors 2 -> ui1 review -> uj QA. Proceed.
