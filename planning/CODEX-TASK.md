## STATE (updated 2026-11-12T23:59 by claude-opus)
Last commit: (this commit) 1.6.11 control: FIX-DAW-E8b controller mapping dialog review fixes (Claude)
Done: cp1, cp2, cp3, cp4, cp5, cp6, cp7, cp8
Next action: none; re-review planning/queue/3575c1b-UIREVIEW-DAW-E8b.md runs next.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty paths listed in planning/reports/FIX-DAW-E8b-learn-dialog-review.md left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-DAW-E8b-learn-dialog-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E8b
Owns: src/renderer/src/components/music/MidiLearnDialog.tsx, src/renderer/src/components/music/Mixer.tsx (button placement only), planning/app/checks/daw-e8b-midi-learn.mjs, planning/app/checks/uireview-daw-e8b.mjs, docs/help/music/controllers.md, src/renderer/src/styles.css (.mixer-tools* and a new .midi-learn-* block only), src/shared/commands.ts + its renderer registration site (one "Controller mappingâ€¦" command only), planning/queue (the one review file 3575c1b only)
Must-not-touch: src/shared/midiControlMap.ts semantics, src/main/midiControlIpc.ts, native/, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the high/medium findings of planning/reports/UIREVIEW-DAW-E8b.md for the Controller mapping dialog. No change to the mapping data model, storage or dispatch.

## Platform fit
- Reuses: Dialog, Button, Notice (src/renderer/src/ui), design tokens; inspector-row/table token sizes.
- Registers: one command "Controller mappingâ€¦" in src/shared/commands.ts (Music Studio context, Tools group), so it appears in Ctrl K; opening it opens the same MidiLearnDialog.
- Specialised: the dialog's three-column row layout (CSS grid under a `.midi-learn-*` class).
- New shared pattern: no.

## Checkpoints
1. **Opener tile (#1, high).** In Mixer > Tools the "Controller mappingâ€¦" Button keeps normal button height (e.g. `align-self: flex-start` on it or wrap it in a row; no stretch). Done when: uireview-daw-e8b shot of the open Tools panel shows a normal-height button (add a Tools-panel shot to the check).
2. **Columns (#2) and status hierarchy (#3).** Rows become a 3-column grid (label | status | actions) with fixed columns so status and Learn line up on every row; status uses the muted secondary text token, a bound source is shown in the normal text colour (or a small bound chip) so bound vs unbound is visible at a glance. Dialog width: `size="M"` / stable width so it does not jump between states. Done when: the check's `rowCols` shows the same status x and the same Learn x on every row, in the shot.
3. **"Other projects" heading (#4).** Split: "Not available yet" (Record) and "Tracks not in this project" (orphans), or one neutral heading "Other bindings". Done when: shot + check text.
4. **Armed state (#5).** Armed row gets a visible highlight (selected-row token); focus moves to that row's Cancel when armed and back to its Learn when learning ends; the status is announced through a polite live region (`role="status"` / `aria-live="polite"`) inside the dialog. Done when: check asserts `document.activeElement` = Cancel after a real `.focus()+click` on Learn, and a live region exists; armed shot re-taken.
5. **Clear all (#6).** Confirm before clearing (shared confirm Dialog, Cancel autofocused) or an Undo in the notice. Pick the confirm (safest). Done when: check opens Clear all, sees the confirmation, cancels, bindings still there.
6. **Registry (#11).** Add the command (no default shortcut needed) so Ctrl K "controller" finds it in Music Studio. Done when: a unit test or the check shows Ctrl K result containing "Controller mapping"; the UI feature inventory updated if the inventory test requires it.
7. Low items (do if cheap): Done as the primary action (`data-primary`), a "?" help popover/link to docs/help/music/controllers.md; update the help page for the new layout/confirm and add one real screenshot.
8. Re-shoot all 7 themes (mirage, studio, hardware, light, gray, pink, hc) at 1366x768 with planning/app/checks/uireview-daw-e8b.mjs, Read the shots yourself, `npm run typecheck`, the tests covering commands/inventory, then commit. Queue ONE review file `planning/queue/3575c1b-UIREVIEW-DAW-E8b.md` (copy planning/queue structure of UIREVIEW-DAW-E8b: Model opus, Agents claude-opus, Lane A, Depends: FIX-DAW-E8b-learn-dialog-review). Review-loop cap: remaining items after 3575c1b go to queue-hold, not another fix round.

## Manager decisions (already made by the reviewer)
- Record stays NOT learnable (3575c); existing Record bindings stay visible + removable.
- Clear all gets a confirm dialog (not undo): safest, smallest.
- The command lives in the registry; the Mixer > Tools button stays as an access point (several access points to one command are fine).
- No change to the mapping storage, IPC or dispatch.
