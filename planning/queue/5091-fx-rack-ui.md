# Task: 1.8.7 slice A - effects, rack and MIDI FX UI (M87-fx-rack-ui)

Status: queued
Model: haiku
Id: M87-fx-rack-ui
Release: 1.8.7
Lane: A
Size: small
Depends: M87-midi-fx
Owns: src/renderer/src/components/ music panels, src/renderer/src/store/ music bindings, src/shared/music/, test/, docs/help/, docs/journeys/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up, existing feature removal
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts; UI command/registry tests for the new commands; npm test and npm run build once before the last commit
Output: commit sha(s), report with the fidelity/difference table, screenshot paths in every theme

Preservation: MS-1 MS-6 MS-7 UI.
Binding acceptance: planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38 and planning/roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md.

## Goal and acceptance
Integrate effect, MIDI FX and rack controls, zone editor, macros and presets into the SHARED panels. Done when keyboard add/bypass/reorder/edit/reset and one undo restore the correct saved state, all new processors are reachable, actual renders match the controls, and the help page and real screenshots accompany the J1 compose/mix workflow.

Journey: J1.

## Platform fit
- Reuses: shared Inspector, component library and design tokens (docs/design-system/), the command registry in src/shared/commands.ts, existing undo.
- Registers: every new effect, MIDI FX and rack command in the command registry (Ctrl K search, shortcuts, customisation).
- Specialised: none. Music Studio only.
- Tests: registry test for each new command; keyboard walk (add, bypass, reorder, edit, reset, undo).
- New shared pattern? No. If a control is missing from docs/design-system/, add it there first.

## Numbered checkpoints
1. Audit the existing inspector and insert UI for reuse; list the controls needed. Done when each new control maps to an existing shared component or a documented addition.
2. Build the panels and register the commands; no duplicate on-screen controls. Done when the registry and keyboard tests pass.
3. Harness check: one keyboard walk and one undo check (`planning/hw.ps1 check <check>`); screenshots in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) and at 1366x768 and 100/150% scale; help page docs/help/music/effects.md. Commit `1.8.7 music: M87-fx-rack-ui ... (Claude)`. Update STATE first.
4. Fidelity: put the mockup image and the app screenshot side by side (`npm run fidelity:compose`) and list every difference in the report.

## Manager decisions
- Help text stays out of the working UI: details go in the "?" popover and docs/help.
- Taskbar-safe: popovers and menus stay inside the work area.
- The UIREVIEW task 50911-UIREVIEW-fx-rack-ui.md follows this task and runs before T03.
- Tests never read planning/.
