# UIREVIEW-UX-settings-hardware-setup

Agent: Claude
Result: done
Verdict: **FAIL** (2 medium, 4 low)
Board: planning/designs/concept/SettingsV1.png
Shots read: planning/app/shots/ux-settings-hardware-setup/settings-audio-midi-wizard-1440.png, settings-cameras-1440.png, planning/reports/fidelity/UX-settings-hardware-setup-audio-midi.png
Not reviewed: 1366x768 and other themes/scales (no shot exists; I did not run the harness). Keyboard/focus judged only from the visible focus ring on Driver.

## Difference table
| # | element | board | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Wizard rail state vs. content | Rail tracks the current step (step 2 highlighted, steps done show a check); Back + "Next: <step>" | Cameras shot: Settings is on Cameras & capture, step 3 shows a check, but step 1 "Audio interface" is still the highlighted active step and the primary button says "Next: MIDI". Audio shot: step 1 active, Next: MIDI, but MIDI list is below the fold | Rail current-step, section shown and Next label disagree; user cannot tell where they are in the wizard. No Back button (board has Back) | **medium** |
| 2 | Audio & MIDI body: status and device state | Clean device/rate/buffer row, inputs/outputs | "Looking for audio devices..." is shown permanently while device lists are already populated and a warning is displayed; a driver warning plus the stale line is contradictory/honesty issue | Stale/misleading status text | **medium** |
| 3 | Audio & MIDI density at 1440x900 | Fits on one screen incl. MIDI controllers | Dialog body scrolls; MIDI inputs (wizard step 2) only a sliver visible at the bottom; latency stats block (7 rows of "—") dominates. Advanced diagnostics at Primary tier | Priority tier wrong: Advanced latency stats should be collapsed; step 2 content not reachable without scroll. 1366x768 will be worse (unshot) | low (becomes medium if 1366 shot confirms) |
| 4 | MIDI controllers UI | Per-device rows with Mapped / Learn mapping | Plain checkbox list ("Komplete Kontrol DAW - 1") | Learn/mapped status not shown; reason given by builder (existing API). Next step for an unknown device not obvious | low (builder-recorded) |
| 5 | Top chrome | Reset section, Ctrl K search chip, Saved indicator, status bar (autosave, CPU) | Dialog with title + Run setup wizard; search is in nav; no Reset section, no Saved indicator inside dialog | Builder recorded as Flexible; Reset section MISSING | low |
| 6 | Cameras preview | Preview step | Large empty dark rectangle before Preview is pressed, no placeholder text; also "Looking" not an issue here | Empty state unlabeled | low |
| 7 | Accent colour | Purple primary | Pink brand gradient accent | Theme token (Mirage); Flexible | info |
| 8 | Wizard step list | 5 steps incl. DMX | 4 steps, DMX hidden until Lighting exists | Matches owner rule (hide unfinished) | OK |
| 9 | Menu row / dialog placement | Menu row present | Menu row present, dialog inside work area, centred | OK | OK |

## MISSING with builder reason
- Reset section: builder deferred to this review. Needs a real implementation or an explicit decision not to add it.
- Saved/CPU status inside Settings: Flexible (app status bar outside dialog shows it).
- MIDI Learn mapping CTA: existing MidiInputsSetup API only.

## UX checks
- Duplicate controls: none seen (one search field, one wizard entry).
- Registry: wizard entry reachable only from the dialog button; confirm "Run setup wizard" is a registered command (not verified by me).
- Keyboard/focus: Driver shows a focus ring; rest not verified.

## Follow-up
Fix task queued: planning/queue-b/UX-settings-hardware-setup1a-FIX-UX-settings-hardware-setup-review.md; new review UX-settings-hardware-setup1b-UIREVIEW required after it (review-loop cap: one fix round only; leftovers go to queue-hold).
