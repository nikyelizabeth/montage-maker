# UIREVIEW-DAW-D16b-review2 — re-review of the piano roll › More popover (real-time bounce controls)

Agent: claude-opus (independent reviewer; did not build FIX-UX-DAW-D16b-review2)
Date: 2026-11-09
Result: done
Verdict: **FAIL** (0 high, 1 medium, 3 low). The original N1 problem is fixed: the popover is no longer clipped and stays inside the window in every shot. N2, N3 and N6 are fixed and N4 is an accepted decision. New medium item N8: the popover stays where it was placed when its anchor (the piano-roll toolbar "More" button) scrolls out of view. In every shot except the remount shot, including the help image, it hangs from a button you can't see. It covers the lower panel's "Collapse" button (1366) or cuts through the MIDI Editor tab row (1280 and help image), and the user can't see the toggle that closes it. Fix task: `planning/queue/3452b1d1-FIX-UX-DAW-D16b-review3.md`. A new review `3452b1d2-UIREVIEW-DAW-D16b-review3` must follow it.

## Images read (checkpoint 1)
| Image | State | Read | Anchor (More) visible? |
|---|---|---|---|
| planning/app/shots/rt-bounce-idle-mirage-1366x768.png | Mirage idle | yes | no (popover below a hidden anchor, covers "Collapse") |
| planning/app/shots/rt-bounce-idle-light-1366x768.png | Light idle, focus on Bounce to audio | yes | no |
| planning/app/shots/rt-bounce-idle-hc-1366x768.png | HC idle, focus on Bounce to audio | yes | no |
| planning/app/shots/rt-bounce-recording-mirage-1366x768.png | Mirage recording, Cancel focused + tooltip | yes | no |
| planning/app/shots/rt-bounce-recording-light-1366x768.png | Light recording | yes | no |
| planning/app/shots/rt-bounce-recording-hc-1366x768.png | HC recording | yes | no |
| planning/app/shots/rt-bounce-recording-mirage-1366x768-125.png | 125 % recording | yes | no |
| planning/app/shots/rt-bounce-idle-mirage-1366x768-125.png | 125 % idle | yes | no |
| planning/app/shots/rt-bounce-remount-recording-1366x768.png | after Mix → Arrange during a bounce | yes | **yes**: flipped above the piano-roll More, correct |
| planning/app/shots/rt-bounce-recording-1280x800.png | 1280x800 recording | yes | no (popover at x≈20 over the tab row) |
| planning/app/shots/rt-bounce-done-1280x800.png | 1280x800 done | yes | no |
| planning/app/shots/rt-bounce-done-1366x768.png | 1366 done (flipped above, over the mixer) | yes | no |
| planning/app/shots/rt-bounce-ctrlk-cancel-1366x768.png | Ctrl K "Cancel real-time bounce" | yes | no (popover behind the dimmed palette) |
| docs/help/music/images/instrument-bounce-realtime.png | help image (= 1280 recording) | yes | no |

Also read (read only): src/renderer/src/components/usePopoverPlace.ts (whole, 32 lines). It places the popover once on open and again on window `resize` only. It has no scroll listener and does not watch the popover's own size, so it does not follow an anchor that scrolls inside the lower panel. It also does not re-measure when the status + Cancel row is added (the popover grows from 152 to 182 px in the 1366 shots). Shared users: src/renderer/src/ui/Controls.tsx, src/renderer/src/ui/Popup.tsx.

## Original findings (UIREVIEW-DAW-D16b-fix)
| # | Finding | Now (evidence) | Status |
|---|---|---|---|
| N1 | More popover clipped by the lower panel at 1366x768 / 125 % | fixed-position, all six sections visible, inside the window in every shot (Mirage/light/HC 1366, 125 % idle + recording, 1280) | fixed (but see N8) |
| N2 | Sampler on the bounce row | own row in idle, recording and done shots; no jump on start | fixed |
| N3 | Mode label not dimmed | "Mode" dims with its list in all three recording shots and 125 % | fixed |
| N4 | HC disabled text | recording-hc: disabled Freeze/Bounce/Mode dim grey on black but readable; decision recorded (WCAG-exempt, no HC rule) | accepted (decision) |
| N5 | Esc only on focused Cancel | manager decision | accepted |
| N6 | status/Cancel lost on remount | remount shot: "Recording in real time… 0:01" + Cancel, Mode still Real-time | fixed |
| N7 | "Edit" category | manager decision | accepted |

## Visual / consistency table (new items)
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| N8 | More popover vs its anchor | Popover hangs from a visible More button (like the remount shot), and moves with it or closes when the anchor scrolls | Every default shot: the lower panel is scrolled (grid focus) so the piano-roll toolbar and its More button are out of view, and the popover stays at its open-time position. 1366: it covers the panel's "Collapse ▾" button and the end of "MIDI notes · clip 1 · scale lo…". 1280 + help image: its top edge cuts through the MIDI Editor / Drum Rack / Keyboard tab labels, 600 px left of "Collapse". The done-1366 shot flips above a hidden anchor, over the mixer strips | The popover looks detached and covers unrelated panel controls. The user can't see the More toggle to close it (`<details>` has no outside-click close by design). The builder's done-when said "WITHOUT scrolling the lower panel", but the panel is scrolled (71 px) in all those shots | **medium** |
| N9 | Help image docs/help/music/images/instrument-bounce-realtime.png | Clean, representative state | Shows the N8 state (popover over the tab row, anchor hidden) | The help page teaches a broken-looking layout | low (fixed together with N8) |
| N10 | Popover height when the status row appears | Re-placed or re-measured when its content grows | Placement is computed only on open/resize. At 1366 the recording popover grows down to y≈745 (still inside). Near the window bottom, or after the flip-above case, the added row can overflow or the popover can move away from the anchor | Works in the shots; risk is inferred from code | low |

## Usability table
| # | Area | Finding | Evidence | Severity | Recommendation |
|---|---|---|---|---|---|
| N8 | Anchor scrolled out of view (the Codex decision the task asked me to judge) | **Not acceptable.** The More body is a popover that belongs to a toolbar button. When that button is not visible the popover floats over the panel's Collapse button and tab row, and closing it needs the hidden toggle. Clicking the note grid is ordinary use and scrolls the panel (that is what the harness does), so real users hit this, not only the harness | shots above; usePopoverPlace.ts:27-29 | medium | (a) re-place on any scroll (capture-phase `scroll` listener on window) and on popover size changes (ResizeObserver), in the shared hook so Controls/Popup benefit too. (b) If the anchor is scrolled fully out of its scroll container's visible area, keep the popover open (a running bounce must keep Cancel) but pin it to the visible edge of that container, never over unrelated controls. Or scroll the anchor back into view (`scrollIntoView({block:'nearest'})`) when the popover opens or its content changes. (c) Focusing the note grid should not scroll the toolbar away (`focus({preventScroll:true})`), where that is the cause. (d) Harness: assert the anchor rect is inside the visible panel area and the popover touches the anchor (gap ≤ 8 px) in every shot |
| U-dup | Duplicate controls | none: Freeze/Bounce/Cancel are single registry commands; Cancel shown only while running | ctrlk shot | — | — |
| U-look | Look-alike buttons | Freeze track / Bounce to audio / Transform… / Scale… / Delete MIDI clip all use the same secondary Button. The destructive "Delete MIDI clip" is not visually distinct | idle shots | low (pre-existing, outside this task) | note only; consider the shared danger variant in a later More-popover pass |
| U-tier | Priority tier | Freeze/Bounce are Advanced (in More) + Ctrl K; status/Cancel appear in context. Correct | — | — | — |
| U-label | Labels/tooltips | "Offline / Real-time" + tooltip; Cancel tooltip "Stop the real-time bounce; nothing is saved (Esc)" is clear | recording-mirage | — | — |
| U-next | Next step obvious | Status "Recording in real time… 0:01" + focused Cancel; Jobs count "1" in the bar | recording shots | — | — |
| U-space | Clutter vs space | popover compact (560x152 idle); no wasted rows | — | — | — |
| U-1366 | 1366x768 | all controls reachable without scrolling (N1 fixed), apart from the anchor problem N8 | — | see N8 | — |
| U-kbd | Keyboard/focus | focus to Cancel on start and back to "Bounce to audio" after (idle-light/hc); remount does not steal focus | shots | — | — |

## Owner rules checked
- Menu row File Edit View Media AI Tools Window Help present in every shot: ok.
- "Music Video" naming (Video | Music | Music Video): ok.
- Estimate chip "Est. mix: 1–2 s" before the page buttons, "AI" brand button: ok.
- Taskbar-safe: popover inside the window in every shot: ok. Its relation to the anchor fails (N8).
- Tokens/typography: shared Button/Select, disabled opacity token: ok.
- Out of scope (not rated here, noted for the manager): the studio bar shows both the left studio pill and the "Arrange / Mix / Edit" segmented control on the right. Check against the "ONE page selector, always on the LEFT" rule (owner 2026-11-08 23:09) in a separate review if it isn't already covered.

## MISSING items with stated reason
- N4 HC disabled token: not changed. Reason: disabled controls are WCAG-exempt and the HC theme has no own disabled-contrast rule (builder decision). Reviewer accepts.
- N5, N7: manager decisions, no change.

## Codex decisions (reviewer)
- N8 rated medium, not high: no control is lost (Ctrl K Cancel works, popover fully visible), but the popover covers unrelated panel controls and its toggle in most default-state shots and the help image. The task explicitly asked for a judgement of the builder's "anchor scrolled out of view" decision, and the builder's own done-when required shots without a scrolled lower panel.
- N9 and N10 go into the same fix task (same hook/popover). U-look (danger style for Delete MIDI clip) is pre-existing and outside this screen's change, so it is noted only.

## Follow-ups
- `planning/queue/3452b1d1-FIX-UX-DAW-D16b-review3.md` (Opus), then a new review `3452b1d2-UIREVIEW-DAW-D16b-review3`.
- Manager writes the SIGNOFF line after a PASS.
