# UIREVIEW-DAW-D16b-fix — re-review of the real-time bounce controls (piano roll › More)

Agent: claude-opus (independent reviewer; did not build FIX-UX-DAW-D16b-review)
Date: 2026-11-09
Result: done
Verdict: **FAIL** (0 high, 1 medium, 6 low). All 13 original findings (V1-V8, U1-U5) are fixed. The single medium item is the More popover being clipped by the lower panel at 1366x768 and 125 % (pre-existing placement, flagged by the builder for the reviewer to judge; it makes the bounce controls and the rest of More partly invisible at a required size). Fix task: `planning/queue/3452b1c-FIX-UX-DAW-D16b-review2.md`; a new review `3452b1d-UIREVIEW-DAW-D16b-review2` must follow it.

## Images read (checkpoint 1)
| Image | State | Read |
|---|---|---|
| planning/app/shots/rt-bounce-idle-mirage-1366x768.png | Mirage idle | yes |
| planning/app/shots/rt-bounce-recording-mirage-1366x768.png | Mirage recording | yes |
| planning/app/shots/rt-bounce-idle-light-1366x768.png | Light idle (focus back on Bounce to audio) | yes |
| planning/app/shots/rt-bounce-recording-light-1366x768.png | Light recording | yes |
| planning/app/shots/rt-bounce-idle-hc-1366x768.png | High contrast idle | yes |
| planning/app/shots/rt-bounce-recording-hc-1366x768.png | High contrast recording | yes |
| planning/app/shots/rt-bounce-ctrlk-cancel-1366x768.png | Ctrl K "Cancel real-time bounce" while recording | yes |
| planning/app/shots/rt-bounce-done-1366x768.png | done, 1366x768 | yes |
| planning/app/shots/rt-bounce-recording-1280x800.png | recording, 1280x800 | yes |
| planning/app/shots/rt-bounce-done-1280x800.png | done, 1280x800 (More popover fully visible) | yes |
| planning/app/shots/rt-bounce-recording-mirage-1366x768-125.png | recording, 125 % | yes |
| docs/help/music/images/instrument-bounce-realtime.png | help image (= 1280 recording) | yes |

Also read (read only): src/renderer/src/components/music/InstrumentFreeze.tsx (whole, 145 lines), src/shared/commands.ts:137-139, src/renderer/src/components/music/PianoRoll.tsx:155-159 (More = `<details class="piano-more">`, body holds InstrumentPicker, InstrumentFreeze, SamplerEditor in one flow), planning/reports/UIREVIEW-DAW-D16b.md, planning/reports/FIX-UX-DAW-D16b-review.md. No re-shoot needed: every shot listed in the task exists.

## Original findings
| # | Original finding | Now (evidence) | Status |
|---|---|---|---|
| V1 | Sentence in option label | "Offline" / "Real-time"; explanation in `BOUNCE_MODE_TITLE` tooltip (InstrumentFreeze.tsx:128) | fixed |
| V2 | Mode list full-width row above the actions | compact "Mode [Real-time ▾]" after Freeze/Bounce on the same row, narrower than the two buttons (all 1366/1280 shots) | fixed |
| V3 | Temp path over the grid, also in help image | no overlay or path in any shot or the help image; cause (Saved toast under panels) stated and fixed in product (toast z-index) | fixed |
| V4 | Raw `<button>` | shared `Button` for Freeze/Bounce/Cancel (lines 122, 123, 136) | fixed |
| V5 | Cramped status text | "Recording in real time… 0:01" at readable size with a normal gap before Cancel (all recording shots) | fixed |
| V6 | Disabled list shows mode | still disabled on Real-time while busy | ok |
| V7 | Done state | busy UI gone, controls re-enabled (done shots) | ok |
| V8 | Themes/scales not shot | Mirage/light/HC 1366x768, 1280x800, 125 % shot | fixed |
| U1 | Not registry commands | `music.freezeTrack` / `music.bounceTrack` / `music.cancelBounce` (commands.ts:137-139); Ctrl K finds Cancel while recording (ctrlk shot) | fixed |
| U2 | Focus lost on start | Cancel has the focus ring in the 1366 recording shots; idle-light/hc show focus back on "Bounce to audio"; Esc on Cancel cancels (line 141) | fixed |
| U3 | No time shown | elapsed "0:01" in status; progress stays in Jobs (top-bar job count "1") | fixed |
| U4 | Honest UI | Real-time kept, compact | ok |
| U5 | 1366/125 % fit | the bounce row itself fits; but see N1 (the popover around it does not) | fixed for the row; N1 new |

## Visual / consistency table (new items)
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| N1 | More popover at 1366x768 and 125 % | Popover fully visible inside the work area (owner rule "menus, popovers… stay inside the visible work area"), like the 1280x800 done shot where it overlays the grid in full | At 1366x768 the popover body is inside the lower panel's scroll area: idle-mirage clips the right edge ("Instrument De…", "Delete MIDI" cut); recording shots (all themes) and 125 % cut the top row (Find instrument / Instrument) and the bottom row (Sampler / Transform notes…); panel shows its own scrollbars | Pre-existing placement, but at a required size the user must scroll the lower panel to reach the bounce controls and the rest of More | **medium** |
| N2 | "▶ Sampler" disclosure | Its own row (separate section) | Sits on the Freeze / Bounce / Mode row in idle/done shots (flex flow of the More body), and jumps to the next row while recording (status + Cancel push it down) | Unrelated section looks grouped with the bounce actions; layout shift on start | low |
| N3 | "Mode" label while busy | Label dims with its disabled list | Label stays full contrast while the list and both buttons are dimmed (all recording shots) | Minor state inconsistency | low |
| N4 | HC disabled Freeze/Bounce text | Readable disabled text in HC | Very low contrast grey on black (recording-hc) | Disabled controls are WCAG-exempt; check the HC disabled token | low |

## Usability table
| # | Area | Finding | Evidence | Severity | Recommendation |
|---|---|---|---|---|---|
| N1 | 1366x768 usability | Bounce controls reachable only after scrolling inside the lower panel at 1366x768 / 125 % | shots above | medium | Render the More body as a top-layer popover (shared popover/portal pattern used elsewhere) positioned inside the work area, or let it flip/shrink; re-shoot 1366x768 + 125 % |
| N5 | Esc | Esc cancels only while Cancel has focus; after clicking the grid, Esc does nothing (Ctrl K still works) | InstrumentFreeze.tsx:141 | low | Acceptable; optionally note in the Cancel tooltip / help that Esc works when Cancel is focused (already "(Esc)") — no change required |
| N6 | Remount while recording | InstrumentFreeze is keyed by track (PianoRoll.tsx:159, `key={\`f${t.id}\`}`); `busy` is local state, so switching clip/track mid-bounce remounts it without the status/Cancel row; Cancel stays reachable via Ctrl K and Freeze/Bounce are disabled by the `instrument-track` need. Inferred from code, not harness-verified | code | low | Read busy/realtime from the `instrumentBounce` store (`getBounceUi`) so the status + Cancel survive a remount; add a harness step |
| N7 | Ctrl K category | Commands show category "Edit", same as `piano.*` commands | ctrlk shot, commands.ts:137-140 | — | consistent, no change |

## Codex decisions (reviewer)
- N1 is rated medium although pre-existing: the task asked the reviewer to judge it, it hides part of the reviewed controls at a required size (1366x768), and it breaks the standing owner rule for popovers. It is the only medium item, so the fix task is scoped to it plus the low items; the bounce controls themselves need no rework.
- Low items N2, N3, N6 are put in the same fix task (same popover/component), N4 only as a token check, N5/N7 no change.

## Follow-ups
- `planning/queue/3452b1c-FIX-UX-DAW-D16b-review2.md` (Opus), then a new review `3452b1d-UIREVIEW-DAW-D16b-review2` must follow it.
- Manager writes the SIGNOFF line after the re-review passes.
