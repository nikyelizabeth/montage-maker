# UIREVIEW-DAW-E8b — Controller mapping dialog (Music Studio > Mixer > Tools > "Controller mapping…")

Agent: claude-opus
Result: done
Verdict: **FAIL** (1 high, 5 medium, 4 low) — fix task `planning/queue/3575c1a-FIX-DAW-E8b-learn-dialog-review.md`, followed by one review `3575c1b-UIREVIEW-DAW-E8b` (review-loop cap: this is the one fix round).

Reviewed on develop at 7c5d80a5 (after 3575c FIX-REVIEW-1.6.11 cp1-7), fresh `npm run build` (ok). No board exists for this dialog; judged against the shared Dialog/Button/Notice components, docs/spec/ux-guidelines.md, ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md and CURRENT-RULES.

## Evidence (real harness, 1366x768, fresh isolated profile, MM_TEST_WINDOW_MODE default = desktop)
Reviewer-only check `planning/app/checks/uireview-daw-e8b.mjs` (new; the builder check shoots one theme and only the empty state). It seeds the profile table through `window.api.audio.midiControl.set` (Play = Note 36; a Record binding; a volume binding for a track not in this project), opens the dialog from the Mixer button, shoots all 7 themes, arms "Stop", and walks the keyboard.
- `planning/app/shots/uireview-daw-e8b-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png` (bound + "Other projects" state)
- `planning/app/shots/uireview-daw-e8b-armed-mirage-1366x768.png` (armed state)
- Builder shot `planning/app/shots/daw-e8b-midi-learn-1366x768.png` is pre-3575c (still shows a learnable Record row) and is superseded.

Check output (verbatim, abridged): `"seed": {"ok": true}`, `"opened": true`, `"focusOnOpen": "midi-learn-done"`, dialog `w: 465, h: 559` (body not scrolling: `bodyScroll [446, 446]`), `rowCols` (x of label / status / button per row) = `[467,501,605,674] [467,504,566] [467,506,569] [467,568,631] [467,547,609] [467,571,634]`, `tabWrap: {last: "×", now: "Learn", first: "Learn"}`, `armed: {cancel: true, live: <mixer meter output aria-live="off">}`, `escape: {closed: true, focus: "mixer-midi-map"}`.
Ctrl K: the scripted query did not filter the list (inconclusive in the harness); `Grep (?i)controller|midi.?map|midi.?learn` over `src/shared/commands.ts` = **no matches** → the dialog has no registry command.

Not shootable here (no MIDI hardware / no learn event): the refusal Notice (warn) and the "Bound." neutral notice. Listed as untested; the Notice component is shared and already QA'd elsewhere.

Builder observations verified:
- "Narrow dialog, columns don't align": **confirmed** (now 465 px wide when an extra row exists, 262 px without; status and button x drift row by row, 501–571 and 566–674).
- "Button inside collapsed Tools disclosure, low discoverability; in Ctrl K?": **confirmed**, no command registry entry, no menu entry. Worse: in the open Tools panel the button renders as a ~155x300 px empty tile (flex stretch), see below.
- "Record row learnable but not dispatched": **fixed by 3575c** — Record is no longer a learnable row; an existing Record binding appears read-only as "Not available yet" with Unbind. Honest. But it is listed under the heading "Other projects", which is wrong for it (see #4).
- "Only empty state shot": now bound, extra-row and armed states shot; refusal untested.

## Difference table (element | expectation | app | difference | severity)
| # | Element | Expectation | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | "Controller mapping…" opener in Mixer > Tools | Normal-height shared Button in the tools row (ux-guidelines: no one-off/odd controls) | Button stretches to the full height of the RecordInputs block: an empty ~155x300 px box with the label centred (all themes, right of "Protected recordings…" text) | Looks like a broken/empty panel; `.mixer-tools-body` is `display:flex; flex-wrap:wrap` and the Button gets `align-items: stretch` | **high** |
| 2 | Row layout | Aligned columns: label · status · actions, like other mapping/keyboard-shortcut tables (ux-guidelines tables/inspector rows) | Each row is a free flex line; status starts at x 501–571 and Learn at x 566–674 depending on label length; Unbind appears only on some rows, shifting nothing into a column | Ragged, hard to scan 11+ rows; Learn buttons zig-zag | medium |
| 3 | Status text | Readable secondary text (`.small` token, muted) | "Not bound" / "Note 36, channel 1" are bold-looking white small text at the same weight as the label in dark themes; no muted colour | Label vs status hierarchy weak; bound vs unbound not distinguishable at a glance (no colour/weight difference) | medium |
| 4 | "Other projects" section | Honest grouping/labels | Heading "Other projects" groups both a **Record** binding ("Not available yet") and an orphan volume binding; Record is not from another project | Misleading heading | medium |
| 5 | Armed state | Clear armed row (highlight) and keyboard focus kept on the row's Cancel; status announced to screen readers | Only the status text changes ("Move a control or press a key…"); no row highlight; Learn is unmounted and replaced by Cancel so a keyboard user's focus falls out of the row (to body); no `aria-live` region in the dialog | Keyboard/a11y regression risk; armed row easy to miss in an 11-row list | medium |
| 6 | "Clear all" | Destructive bulk action confirms or offers undo (ux-guidelines destructive actions) | One click removes every binding of the profile; message "All controller bindings cleared." only, no undo/confirm | Accidental data loss of user setup | medium |
| 7 | Footer actions | Done = primary (Enter default per Dialog contract), Clear all secondary | Both plain Buttons; Done only looks emphasised because it has autoFocus ring | Enter in body does nothing (no primary) | low |
| 8 | Help | "?" popover or help link for the dialog (help-text rule) | None; docs/help/music/controllers.md exists but is not reachable from the dialog | Discoverability of supported messages (CC/note-on only) | low |
| 9 | Armed status text | Full text | "Move a control or press a key…" fits at 1366; fine. In the narrow (no extra rows, 262 px) layout it will push the row wider | Width jumps between states | low |
| 10 | Themes | All 7 themes readable | Mirage, Studio, Hardware, Light, Gray, Pink, HC: all text readable, buttons visible, HC borders visible, focus ring visible | none beyond #1–#3 | — |

## Usability table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | None (one opener, one Clear all, Learn/Unbind per row) | — |
| Priority tier | Controller mapping is a Secondary/Advanced setup action: being in Mixer > Tools is acceptable, but it must also be reachable via Ctrl K (Rare tier rule) | medium (#11) |
| Labels | "Other projects" wrong for Record (#4); "Volume (other project)" lacks the original track name (only the id is stored — acceptable, say "Volume (track not in this project)") | medium / low |
| Registry access | **No command** in src/shared/commands.ts; not in any menu (Tools menu has no MIDI/controller item); not in Ctrl K | medium (#11) |
| Next step obvious | Yes: Learn per row; but bound vs unbound weakly distinguished (#3) | medium (#3) |
| Clutter vs space | 11 rows for 4 tracks fit without scroll at 1366x768 (body 446 px); with 8+ tracks the body scrolls (Dialog contract) — acceptable | — |
| Small window 1366x768 | Dialog inside work area, centred, footer visible | — |
| Keyboard | Focus on open = Done (ok); Tab wraps × → first Learn (ok); Escape closes even while armed and learn mode is turned off by the effect cleanup (ok); focus returns to the opener `mixer-midi-map` (ok); arming loses focus (#5) | medium (#5) |
| Honest UI | Record not learnable any more; existing Record binding visible and removable (good) | — |

Findings #11 (registry) is listed in the usability table only; it goes in the fix task.

## Reviewer deviations
- Created `planning/app/checks/uireview-daw-e8b.mjs` (outside this task's Owns line) because the builder check shoots one theme and only the empty state; it is reviewer evidence only, touches no product code, and the fix task may reuse it. Reason: the task requires every theme and the non-empty states.
- Ran `npm run build` (out/ was older than 3575c; the old bundle had no "Not available yet" string).

## Follow-up
- `planning/queue/3575c1a-FIX-DAW-E8b-learn-dialog-review.md` (one fix round). Its builder queues the single re-review `3575c1b-UIREVIEW-DAW-E8b`; anything left after that goes to queue-hold (review-loop cap).
- Manager: SIGNOFF line not written (manager only).
