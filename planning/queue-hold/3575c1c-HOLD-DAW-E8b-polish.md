# Task

Status: queued
Model: opus
Agents: claude-opus
Id: HOLD-DAW-E8b-polish
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E8b-2
Owns: src/renderer/src/components/music/MidiLearnDialog.tsx, src/renderer/src/components/music/Mixer.tsx, src/renderer/src/store/commands.ts (only if option A of cp1), the Ctrl K palette component (only if option A of cp1), src/renderer/src/styles.css (.midi-learn-* only), test/commands.test.ts, docs/help/music/controllers.md
Must-not-touch: native/, mapping storage/IPC/dispatch, src/shared/commands.ts command ids, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Leftovers from the final controller-mapping review (planning/reports/UIREVIEW-DAW-E8b-2.md, items R1–R5). This file is held under the review-loop cap; the manager queues it. No new review round unless the manager asks.

## Platform fit
- Reuses: shared Dialog, Button, Popover, the command registry (src/shared/commands.ts, store/commands.ts).
- Registers: nothing new (the existing `music.controllerMapping`).
- Specialised: none.
- New shared pattern?: only if option A of cp1 is chosen (the palette marks commands that have no bound handler as unavailable). That is a small change to an existing registry behaviour, not a new registry.

## Checkpoints
1. R1 (medium): Ctrl K "Controller mapping…" must not silently do nothing when the Mixer is hidden or detached. Pick the safest option:
   - A: Ctrl K shows commands that have no bound handler as unavailable, with the reason "Open the Mixer first", and Enter does nothing.
   - B: the command's fallback shows the Mixer panel and then opens the dialog.
   Done when: a unit test (option A: palette availability for a command with no handler) or a harness check (option B: Mixer hidden → Ctrl K → dialog open) passes.
2. R2 (low): after Cancel on the "Clear all" confirm, focus returns to "Clear all…". Done when: the uireview-daw-e8b check prints `clearCancel.focus: "midi-learn-clear"` (or the opener's test id).
3. R3 (low): the "?" popover links to the help page (Help › "Edit MIDI controller data", section Controller mapping) through the existing help-open command. Done when: clicking the link opens the help panel at that section.
4. R4/R5 (low): align the header × with the "?" button. Label orphan rows "Volume (track not in this project)" / "Pan (track not in this project)". Done when: shot taken and the label is visible in the check output.
5. Typecheck plus the targeted tests. Run the full `npm test` before the commit (CSS rule 2026-11-10). Re-shoot mirage and light, and update the help screenshot if it changed.

## Manager decisions (already made)
- Record stays NOT learnable; existing Record bindings stay visible and removable.
- Clear all keeps the confirm dialog (Cancel autofocused), not undo.
- Do not move the dialog host or redesign the registry. R1 is fixed by palette availability (A) or a show-Mixer fallback (B), nothing larger.
- No change to mapping storage, IPC or dispatch.
- R6 (studio/hardware shots look like mirage) is an evidence limit; the nightly qa:ui matrix covers it. Not in scope.
