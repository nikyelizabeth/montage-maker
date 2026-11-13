# UIREVIEW-ST6c2-send-mtc

Agent: claude-opus (independent reviewer; did not build this screen)
Screen: Settings > Audio & MIDI > Timecode sync: the new third card "Send MTC" and the MTC footer status texts.
Target: planning/designs/concept/SettingsV2.png. The board has no timecode region, so the target is its LATENCY TEST card pattern (same reading as UIREVIEW-ST6c-fix).

**Verdict: PASS** (no high/medium differences; 4 low items go to a queue-hold polish note, no fix task).

## Journey status
Music > sync to other gear: "send MTC to a MIDI device" is now possible from Settings. No journey stage regressed (Follow and Send LTC cards are unchanged in every shot).

## Images read (checkpoint 1)
- Board: planning/designs/concept/SettingsV2.png
- planning/app/shots/st6c2-mtc-mirage-1366x768.png
- planning/app/shots/st6c2-mtc-studio-1366x768.png
- planning/app/shots/st6c2-mtc-hardware-1366x768.png
- planning/app/shots/st6c2-mtc-light-1366x768.png
- planning/app/shots/st6c2-mtc-gray-1366x768.png
- planning/app/shots/st6c2-mtc-pink-1366x768.png
- planning/app/shots/st6c2-mtc-hc-1366x768.png
- planning/app/shots/st6c2-mtc-mirage-1440x900.png
- planning/app/shots/st6c2-mtc-studio-1440x900.png
- planning/app/shots/st6c2-mtc-hardware-1440x900.png
- planning/app/shots/st6c2-mtc-light-1440x900.png
- planning/app/shots/st6c2-mtc-gray-1440x900.png
- planning/app/shots/st6c2-mtc-pink-1440x900.png
- planning/app/shots/st6c2-mtc-hc-1440x900.png
All 14 st6c2 shots exist; none had to be retaken. Source read for labels/defaults: src/renderer/src/components/music/TimecodeSyncSetup.tsx lines 60-99 and 185-221.

## Board vs app
| Element | Board (LATENCY TEST card) | App (Send MTC) | Difference | Severity |
|---|---|---|---|---|
| Container | bordered rounded card, small-caps eyebrow | same Card as Follow / Send LTC, "SEND MTC" eyebrow in accent colour | none in pattern | - |
| On/off | action at the card header right (Run again) | Switch at header right, same x as the Send LTC switch | none | - |
| Field | label above a filled control | "MTC output" label above Select + (i) 4 px right | none | - |
| Field width | cells fill the card width (3 equal tiles) | one Select in column 1 of a 3-column grid; columns 2-3 empty | right two thirds of the card are empty | low (accepted by builder to align with Send LTC; reads fine at both sizes) |
| Status | short inline status text | footer line under the cards: chip + "Leader ready (sends while playing) · Turn this output on in MIDI devices to send MTC." | content ok, wording ambiguous (see UX-1) | low |
| Spacing | 12-16 px card gap | same gap between the three cards | none | - |
| Themes | - | mirage, studio, hardware, light, gray, pink, hc at 1366x768 and 1440x900: text readable, switch on-state visible, Select border/chevron visible, (i) visible; hc has strong outlines | studio and hardware render identical to mirage inside this dialog (known, shell-level, also noted in UIREVIEW-ST6c-fix) | low (not this screen) |
| Small window | - | at 1366x768 the whole card + footer + Test loopback fit above the dialog fold; footer text on one line | none | - |

## UX findings
| # | Check | Finding | Severity |
|---|---|---|---|
| UX-1 | Unclear labels | With two senders the footer still says "Leader ready (sends while playing)" for LTC. Next to the MTC text the user cannot tell which leader is meant. Suggest "LTC ready (sends while playing)" / "LTC sending hh:mm:ss:ff", matching "MTC ready" / "MTC sending". | low |
| UX-2 | Unclear labels / tooltip | The section (i) "Timecode sync" still says "...or send LTC from this one"; it should say "send LTC or MTC". | low |
| UX-3 | Honest UI | Send MTC on with no output chosen gives no footer text (line 84 requires mtcOutputId). The Select shows "Choose a MIDI output", so nothing is hidden, but a short "MTC: choose an output" in the footer would close the loop. | low |
| UX-4 | Honest UI | When the chosen output is not on in MIDI devices the footer says so ("Turn this output on in MIDI devices to send MTC."), and the pump never opens a port. Truthful. | pass |
| UX-5 | Duplicate / look-alike controls | One Switch per sender, same component and place as Send LTC; no second MTC control elsewhere. "Test loopback" stays LTC-only and is disabled unless LTC follow + leader (its title says so). | pass |
| UX-6 | Priority tier | Setting in Settings (Secondary/Advanced), no toolbar control: right tier for a rarely changed sync option. | pass |
| UX-7 | Ctrl K | No new command (Send MTC is a setting; "Toggle timecode leader" stays LTC). Settings search reaches the Timecode sync section. Acceptable. | pass |
| UX-8 | Keyboard / focus | Shared Switch and Select (focusable, labelled "Send MTC" / "MTC output"; switch label hidden visually but kept for AT). Select disabled while off, like the LTC fields. Focus ring not visible in shots (none focused); not a new pattern. | pass |
| UX-9 | Default value | Select defaults to "Choose a MIDI output" (or "No MIDI outputs found"); the shots show Microsoft GS Wavetable Synth only because the check chose it. No output is picked for the user. | pass |

## Result
- Verdict PASS: no high/medium items, so no 3587cc1a fix task and no 3587cc1b review (review-loop cap respected).
- Low items UX-1..UX-3 (+ empty grid columns) are written to planning/queue-hold/3587cc1p-POLISH-ST6c2-mtc-texts.md.
- Visual fidelity sign-off is the manager's (SIGNOFF.md not touched).
- Result: done
