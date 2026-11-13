# UIREVIEW-DAW-E8b-2 — Controller mapping dialog, final review round

Agent: claude-opus
Result: done
Verdict: **PASS** for this review round. All 10 first-round findings are fixed and there are no high findings. **One medium** is still open (#R1: the Ctrl K command does nothing when the Mixer is hidden or popped out), plus 5 lows. Because of the review-loop cap these go to `planning/queue-hold/3575c1c-HOLD-DAW-E8b-polish.md`, not to another fix round.

I reviewed develop at 1c5908a5 (it includes fix 9841ac6f). I ran a fresh `npm run build` (ok) and took the evidence myself. I did not build the fix.

## Evidence
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e8b.mjs` (MM_TEST_WINDOW_MODE default = desktop, isolated profile). Verbatim output, abridged:
- `"opener": {"w": 155, "h": 32}`, `"opened": true`, `"focusOnOpen": "midi-learn-done"`
- `"geom": {"x": 403, "y": 57.3, "w": 560, "h": 653.4, "bodyScroll": [530, 530]}`. Rows: Play (Note 36, ch 1) · Stop/Loop/Audio 1–4 volume/pan (Not bound) · "Not available yet": Record (Note 38, ch 1) · "Tracks not in this project": Volume (CC 7, ch 1)
- `"rowCols"`: 13 × `[426, 588, 796]`, `"colsAligned": true`, `"widthStable": 560`
- `"statusColors": {"bound": "rgb(230, 232, 238)", "unbound": "rgb(156, 162, 178)"}`
- `"tabWrap": {"last": "×", "now": "?", "first": "?"}`
- `"armed": {"cancel": true, "focus": "midi-learn-cancel", "armedRow": "Stop", "rowBg": "color(srgb 1 0.31 0.60 / 0.18)", "live": "Learning Stop. Move a control or press a key…"}`
- `"afterCancel": {"focus": "midi-learn-start", "label": "Learn Stop", "live": ""}`
- `"clear": {"q": "This removes all 3 controller bindings from your profile, including those for other projects. You can learn them again.", "focus": "midi-learn-clear-cancel"}`
- `"clearCancel": {"confirmGone": true, "dialogOpen": true, "bindings": 3, "focus": "midi-learn-start"}`
- `"help": "Press Learn, then move a fader or knob (CC) or press a pad or key (note) on your MIDI controller. Bindings belong to your profile, not the project. More in Help: “Edit MIDI controller data”, section Controller mapping."`
- `"escape": {"closed": true, "focus": "mixer-midi-map"}`
- `"ctrlK": {"items": ["Controller mapping…Tools", …], "opened": true}`

I opened and looked at every one of these shots: `planning/app/shots/uireview-daw-e8b-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`, `-tools-mirage-`, `-armed-mirage-` and `-clear-confirm-mirage-1366x768.png`.

Source check: `src/renderer/src/components/music/Mixer.tsx:672` registers `music.controllerMapping` only when the window is not a pop-out view window. `MusicWorkspace.tsx:273/278` mounts the Mixer only when it is docked or when the mixer panel is shown and not detached. `store/commands.ts:38`: runCommand returns false when no handler is bound.

## First-round findings
| # | Finding | Status | Evidence |
|---|---|---|---|
| 1 high | Opener stretched to a ~155x300 empty tile | **fixed** | opener 155x32; tools shot shows a normal button next to the recorder text |
| 2 | Ragged columns | **fixed** | x positions identical on all 13 rows; dialog width fixed at 560 |
| 3 | Weak status hierarchy | **fixed** | unbound is muted grey (156,162,178); bound is text colour and bold (230,232,238). Visible in all 7 themes |
| 4 | "Other projects" heading wrong for Record | **fixed** | separate headings "Not available yet" (Record) and "Tracks not in this project" (orphan volume) |
| 5 | Armed state: highlight, focus, live region | **fixed** | the armed row has a tint and an accent left edge (armed shot); focus moves to Cancel and then back to "Learn Stop"; polite live region announces "Learning Stop. …" and is cleared after Cancel |
| 6 | Clear all had no confirm | **fixed** | "Clear all…" opens a confirm dialog that states the count and the scope; Cancel is focused; after Cancel the bindings are still 3 and the dialog stays open |
| 7 low | Done not primary | **fixed** | Done uses the brand-pink primary style in every theme |
| 8 low | No help | **fixed** | "?" popover in the header with a short help text (see the low item #R3 below) |
| 9 low | Width jumps | **fixed** | fixed width 560 |
| 11 | No Ctrl K / registry command | **fixed with a gap** | `music.controllerMapping` is in Ctrl K and Enter opens the dialog while the Mixer is mounted. When it is not mounted, see #R1 |

## Difference table (element | expectation | app | difference | severity)
| # | Element | Expectation | App | Difference | Severity |
|---|---|---|---|---|---|
| R1 | Ctrl K "Controller mapping…" when the Mixer is hidden or popped out | Honest UI: a command listed in Ctrl K either runs or is shown as unavailable with a reason (ux-guidelines, registry rule) | The command is listed (needs: unlocked + music/combined studio), but its handler only exists while the docked or visible Mixer is mounted in the editor window. With the Mixer panel hidden, or detached to a pop-out (`isViewWindow()` → no registration, main window shows `Detached`), Enter silently does nothing | Silent no-op from the command palette. The manager decision says not to reopen the registry design, so I am **not** asking for a redesign. Smallest fixes: either the palette greys out or hides commands that have no bound handler, or Enter shows the Mixer first. The decision goes to the hold file | **medium** |
| R2 | Focus after cancelling the "Clear all" confirm | Focus returns to the control that opened the confirm ("Clear all…") | Focus lands on a row's Learn button (`midi-learn-start`) | Keyboard users lose their place in the footer | low |
| R3 | Help "?" popover | A link that opens the help page (help-text rule: the "?" leads to help) | The help page is named in plain text ("More in Help: “Edit MIDI controller data”…") and is not clickable | One extra step | low |
| R4 | Header × vs "?" | Header buttons on one baseline | × sits about 14 px above the vertical centre of the "?" button (all themes) | Small misalignment from the shared Dialog close plus the custom header action | low |
| R5 | Orphan row label | Self-explanatory row | "Volume" under the heading "Tracks not in this project". The heading explains it, but the row alone does not | Fine with the heading; "Volume (track not in this project)" would be clearer for screen readers that read rows | low |
| R6 | Theme evidence | Each theme visibly applied | The studio and hardware shots are visually almost identical to mirage. The check switches the theme through the dataset, and these themes may share dialog tokens | This is a limit of the evidence, not a confirmed defect. All 7 shots are readable, and the nightly qa:ui matrix covers the real theme switch | low |

## Themes (all 7 opened and checked)
Mirage, Studio, Hardware, Light, Gray, Pink and HC all show readable labels. In every theme the muted "Not bound" text is visibly separate from the bold bound source, the buttons and section dividers are visible, Done is primary pink, and the focus ring on Done is visible. HC has clear button borders. In Light the dialog surface is light and the text is dark. Nothing is clipped, and the footer is visible at 1366x768 in every shot.

## Usability table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | None. One opener, one command, Learn/Unbind per row, one Clear all… | — |
| Priority tier | Secondary/Advanced: Mixer > Tools plus Ctrl K. Appropriate | — |
| Labels | Clear; "Clear all…" uses an ellipsis because a confirm follows; the headings are honest | — (R5 low) |
| Registry access | Registered command with a description; the inventory test passes (builder) | medium (R1) |
| Keyboard / focus | Opens on Done; Tab wraps × → "?"; armed focus is handled; Escape closes and returns focus to the opener; the confirm's Cancel is autofocused | low (R2) |
| 1366x768 fit | Dialog 560x653 inside the work area; the body (530 px) does not overflow with 4 tracks; head and footer are fixed when it does | — |
| Honest UI | Record is shown as "Not available yet" and can only be unbound; the confirm states the count and that other projects are affected | medium (R1) |
| Help-text rule | No paragraphs in the dialog; the explanation sits behind "?" | — (R3 low) |

## Accessibility
Live region (polite) and `aria-current` on the armed row: verified through the check output. I did not run an axe scan: this check has no axe pass and I did not add one, so critical axe violations are **untested** for this dialog. The shared Dialog/Button/Popover components are covered by the A11Y foundation work.

## Untested
- The refusal Notice and the "Bound." notice. Both need a real MIDI learn event, and no MIDI hardware is available here.
- axe scan (see above).

## Follow-up
- `planning/queue-hold/3575c1c-HOLD-DAW-E8b-polish.md`: R1 (medium) plus R2–R5 (low). This is the review-loop cap, so the manager decides when to queue it.
- Manager: write the SIGNOFF line (manager only).

## Reviewer deviations
None in product code. The only files written are this report, the hold file and the planning status/log files.
