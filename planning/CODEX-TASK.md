## STATE (updated 2026-11-13 by claude-opus)
Last commit: (this commit) UI-builtin-fx-editors-cp3 cp4 final (cp1 = af116c4cc, cp2 = f92257497, cp3 = 2dc4bf330)
Done: cp1 (MX5c landed c8c7217b: StripSlotsDialog mounts InsertStrip with section.sampleRate; stale menu helpers removed; mounted-strip knob test); cp2 (music.fxOpenEditor/fxBypass/fxSavePreset/fxCompareAB, fx/fxFocus.ts, bound by StripChips (ref-counted), Ctrl K only: Edit-menu row needs src/shared/menuModel.ts = outside Owns -> follow-up)
Done also: cp3 (planning/app/checks/fx-editors-cp3.mjs, shots fx-editors-cp3-* at 1366x768 + 1440x900, 7 themes + 150 %; EQ 4-column layout; menu point / root zoom). Shared defects found (outside Owns): usePopoverPlace ignores the root-zoom UI scale (menus off-window at 150 %), MenuList does not move focus into a menu -> follow-up 3499uhc.
Done also: cp4 (docs/help/music/effects.md + 2 shots, basics/README/presets links, tutorial step "Add an EQ to a vocal"); report planning/reports/UI-builtin-fx-editors-cp3.md; follow-up queue/3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu.md.
Next action: none (task done); manager may re-queue 3499uh1 UIREVIEW.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UI-builtin-fx-editors-cp3
Release: 1.6.11
Lane: A
Size: medium
Depends: MX5c-strip-insert-send-slots-ui
Owns: src/renderer/src/components/music/InsertStrip.tsx, src/renderer/src/components/music/insertStrip.css, src/renderer/src/components/music/fx/, src/shared/audioInserts.ts (only the NO_EDITOR_YET / insertTypeInMenu / stripParams / presetInMenu helpers and their comments, never the parameter tables), src/shared/commands.ts (new command entries only), src/shared/commandOrganisation.ts (tiers/access points of the new commands only), src/renderer/src/store/musicTrackCommands.ts (handlers of the new commands only), src/shared/plugins/editorWindows.ts (built-in editor keys only), test/, docs/help/ (music effects page + images), planning/design/DESIGN-DECISIONS.md, test/fixtures/ui-feature-inventory.json (regenerated)
Must-not-touch: native/, INSERT_PARAMS tables in src/shared/audioInserts.ts, Mixer strip layout (MX5c owns Mixer.tsx / Strip.tsx), plugin editor native windows
Tests: typecheck; test/insertEditor.test.tsx, test/eqCurve.test.ts, test/audioInserts.test.ts + new command tests; harness check via planning/hw.ps1 check ...; full npm test + build before the last commit (CSS change: full npm test mandatory)
Output: af116c4cc, f92257497, 2dc4bf330, final cp4 commit (see CODEX-LOG)

## Goal
Finish UI-builtin-fx-editors (part 1 of the built-in effect editors) once MX5c has mounted InsertStrip on the mixer strip: commands, the menu helpers, real harness shots in all 7 themes, help page + tutorial. Part 2 (dynamics/time/modulation/saturation/utility visualisations) stays 3499ui.

## Already done (UI-builtin-fx-editors, commits 2fb0f06d, f27913e4 + report commit)
- fx/InsertEditor.tsx: generic editor generated from INSERT_PARAMS for every type (knobs on the automation-lane 0..1 scale = log for Hz/ms; choice lists; dry/wet), preset menu (factory of the type + the profile's user presets via window.api.audio.insertPresets; Save as presetâ€¦, Import preset fileâ€¦), A/B compare, Reset, per-parameter context menu (right-click / Shift+F10): Show automation lane (automatable params + dry/wet) / Reset to default. One gesture = one setInserts command = one undo step.
- fx/insertEditorModel.ts (pure), fx/insertLanes.ts (creates insertParam / insertMix lanes at the playhead; chain target "@master" -> lane target "master").
- src/shared/music/eqCurve.ts + fx/EqCurve.tsx: parametric EQ response curve (same design as native BuiltinEq.h), 6 draggable band nodes (drag freq/gain, wheel/Alt-drag Q, keyboard Left/Right/Up/Down/PageUp/PageDown/Home), HP/LP handles. No spectrum (the engine has none).
- InsertStrip docks the editor under the open insert and offers every type + every factory preset; it has a `sampleRate` prop (default 48000) for the curve.

## Checkpoints
1. Mount check: confirm MX5c mounted InsertStrip (chip click opens it) and pass the project's sampleRate to InsertStrip. If MX5c chose another surface, dock the editor there (no second selector, no duplicate control). Clean the stale helpers in src/shared/audioInserts.ts (NO_EDITOR_YET, stripParams, presetInMenu: InsertStrip no longer uses them; update test/audioInserts.test.ts "parametricEq stays out of the insert menu" accordingly). Done when: a render test opens the editor from the mounted strip and one knob gesture gives exactly one musicCommand.
2. Commands in src/shared/commands.ts: "Open effect editor", "Bypass effect", "Save effect presetâ€¦", "Compare A/B" acting on the open (else first) built-in insert of the selected track; tiers in commandOrganisation.ts (Open/Bypass primary-in-strip = secondary command, Save preset / A-B secondary); Ctrl K + Edit > Mixer entries; `npm run ui:inventory`. Done when: command tests pass and the inventory lists them.
3. Harness shots (EQ editor + generic compressor editor) in all 7 themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) at 1366x768 and 1440x900, 100/150% scale, MM_TEST_WINDOW_MODE=desktop; keyboard walk (Tab through header, knobs, EQ nodes; Shift+F10 menu); popovers stay in the work area. Self-check table vs planning/designs/concept/MixerV2.png styling (no editor board exists). Record placement in planning/design/DESIGN-DECISIONS.md.
4. Help: docs/help/ music effects page (generic editor, EQ curve gestures, presets, A/B, Show automation lane) with real shots via `npm run help:shot`, truthful tutorial step "Add an EQ to a vocal". Report + Status done; then the review 3499uh1 (UIREVIEW-UI-builtin-fx-editors, in queue-hold) can be re-queued by the manager.

## Rules
Help text stays out of the way (no hint paragraphs; "?" popovers). Honest UI: no control that does nothing. All-themes gate applies. Taskbar-safe popovers.

## Manager decisions (already made by claude-opus, 2026-11-13, UI-builtin-fx-editors)
- Built-in editors are React UI docked under the insert in InsertStrip; no detached window (would be a new window type).
- Knobs work on the automation-lane scale (paramToNorm / normToParam), so a knob and its lane move the same way (log for Hz/ms/s ranges of a decade or more).
- Choices (shape, slope, sync, note value, mode, oversampling, on/off switches) are native select lists (keyboard + typeahead for free); each pick is one undo step.
- Band on/off and shape of the parametric EQ are edited with the generic "Band n shape" lists (Off = band off) next to the curve; the curve nodes edit frequency/gain/Q only.
- A/B compare is view state of the open editor (never saved); B starts as a copy of A; each switch is one undo step labelled "Compare A/B".
- "Show automation lane" creates the lane with the current value at the playhead and is disabled ("Automation lane shown") when the lane exists; not offered for mode switches/latency choices (paramAutomatable).
- The EQ curve shows the settled response only (no glide, no spectrum: the engine provides no spectrum).
- Preset rename/delete/export of user presets are not in the editor menu yet (bridge exists): add them in this task only if cheap, else list them in the report as a follow-up.


## Runner 2026-11-13T10:16:34: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 2026-11-13 11:15: re-queued right after MX5c (InsertStrip mount) so the harness shots can run.
