# UIREVIEW-DAW-CARRY-5c — Music mixer pop-out meters while playing

Agent: claude-opus (independent reviewer; did not build DAW-CARRY-5c)
Date: 2026-11-09
Screen: Music mixer pop-out window, strip and Master level meters relayed from the main window (DAW-CARRY-5c CP4).
Targets: planning/designs/concept/MixerV2.png (strip meters, Master meter); pop-out conventions signed in UIREVIEW-DAW-CARRY-5 / 5-review3 / 5b / 5b-review2.

**Verdict: PASS** — 0 high, 0 medium, 6 low. No fix task queued. Manager SIGNOFF pending.

## Evidence read (all opened as images by the reviewer)
- Board: planning/designs/concept/MixerV2.png
- Builder shots: planning/app/shots/carry5c-mixer-popout-meters-playing.png, carry5c-editor-after-popout-closed.png, docs/help/music/images/mixer-own-window.png
- Reviewer shots (new check `planning/app/checks/carry5c-review-shots.mjs`, isolated data, 1366x768 main window, pop-out 900x600):
  carry5c-review-docked-playing-1366.png, carry5c-review-popout-playing-mirage.png / -light.png / -hc.png / -125.png / -150.png / -1280x800.png,
  carry5c-review-editor-while-popout-plays-1366.png, carry5c-review-popout-clip.png, carry5c-review-popout-stopped.png, carry5c-review-popout-reopened.png
- Side-by-sides: planning/reports/fidelity/UIREVIEW-DAW-CARRY-5c-mixer-popout-playing.png (board | pop-out playing), UIREVIEW-DAW-CARRY-5c-docked-vs-popout.png (docked playing | pop-out playing, same audio window)
- Help: docs/help/music/view-modes.md "The mixer in its own window"; InfoTip text in src/renderer/src/components/music/Mixer.tsx:678; builder report planning/reports/DAW-CARRY-5c.md CP4.

Note on "docked mixer playing at the same time": when the mixer is popped out, the docked mixer is replaced by the "shown in a separate window / Dock back" placeholder (carry5c-review-editor-while-popout-plays-1366.png), so both cannot be visible at once. Parity was measured instead with the same fixture and the same play window (start → 1 s → 10 readings at 100 ms), first docked, then popped out.

## Harness run (verbatim)
`npm run build` OK, then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/carry5c-review-shots.mjs` (fixture: 40 s 440 Hz, L peak 0.6 = -4.4 dBFS, R 0.3 = -10.5 dBFS):
```
PASS docked mixer playing: strip L ≈ -4.4 dBFS, R ≈ -10.5 dBFS, master lit {"l":-4.44,"r":-10.46,"rms":-7.44,"master":0.6,...}
PASS docked mixer: flat after stop {"l":"-Infinity",...,"master":"0.0000",... strip hold "92%", master hold null, "holdText":"-4.7 dB"}
PASS Music mixer pop-out opened
PASS parity: pop-out strip L/R/RMS and master read the same as the docked mixer (±1.5 dB) {"docked":{"l":-4.44,"r":-10.46,"rms":-7.44,"master":0.6},"pop":{"l":-4.44,"r":-10.46,"rms":-7.44,"master":0.6}}
PASS parity: same meter kinds/zones and the same bar paint (Mirage) {docked: z-hot/z-mid/z-mid rms rgb(224,160,48)/rgb(46,212,122)/rgb(46,212,122); pop: identical}
PASS peak hold shown in the pop-out while playing (strip and master) {"strip":"93%","master":"93%","holdText":"-4.4 dB"}
PASS bar sizes in the pop-out vs docked (informative) {"docked":["8x162","8x162","8x162"],"pop":["8x179","8x179","8x179"]}
PASS pop-out light: meters lit while playing {"l":"-4.44","master":"0.6000","bar":"rgb(154, 91, 0)"}
PASS pop-out hc: meters lit while playing {"l":"-4.44","master":"0.6000","bar":"rgb(224, 160, 48)"}
PASS pop-out @125 %: meters lit and inside the strip {"l":"-4.44","stripBottom":561,"meterBottom":427,"ih":600,"meterH":113}
PASS pop-out @150 %: meters lit and inside the strip {"l":"-4.44","stripBottom":672,"meterBottom":511,"ih":600,"meterH":135}
PASS pop-out 1280x800 playing: meters lit, bars grow with the window {"big":{"iw":1280,"ih":800},"h":379,"before":179}
PASS pop-out meters fall back to flat after stop (strip and master) {"l":"-Infinity","master":"0.0000"}
FAIL parity after stop: peak hold / readout behave like the docked mixer {"pop":{"hold":"89%","mHold":null,"text":"-6.6 dB"},"docked":{"hold":"92%","mHold":null,"text":"-4.7 dB"}}
PASS clip latch lights in the pop-out (CLIP) {"clip":"true","text":"CLIP ×1","l":"1.56"}
PASS clip latch stays lit after stop until clicked (like docked) {"clip":"true"}
PASS clicking the latch resets it in the pop-out {"clip":"false","text":"OK"}
PASS re-opened pop-out shows flat meters (nothing stale) {"l":"-Infinity","master":"0.0000","hold":null,"mHold":null}
PASS keyboard: no meter is a tab stop; focus order recorded {"first":["Undo","Redo","Dock back","All","Tracks","Narrow / wide","Shorter faders and meters","Minimum fader and meter height","Taller faders and meters","Fader top +6 dB","About controls in the main win","Select Audio 1","Audio 1 pan","Audio 1 volume"],"meterStops":0,"tip":null}
18/19 passed
```
The one FAIL is the reviewer's own strict check: after stop, the behaviour is the same in both windows (strip peak-hold tick stays, Master hold clears, bars flat), but the last held value differs (docked -4.7 dB, pop-out -6.6 dB) because the pop-out receives the ≤ 30 Hz relay, which drops some of the decaying frames at stop. Recorded as low P4 below. (`tip: null` = the check's selector did not find the InfoTip; its text was read from source instead.) The clip test raised Audio 1 to +6 dB in the throw-away isolated project.

## Table 1 — board vs app (pop-out playing)
| # | Element | Board (MixerV2) | App (pop-out, playing) | Difference | Severity |
|---|---|---|---|---|---|
| B1 | Strip meter moves while playing | meters lit per strip | strips with audio light (Audio 1), silent tracks stay unlit; reads the fixture exactly (-4.44 / -10.46 dBFS) | none — the CP4 goal is met | — |
| B2 | Strip meter shape | one bar per strip, green→amber→red gradient fill | L + R peak bars + RMS bar, solid zone colour (green/amber/red), unlit scale shows the gradient | same meter component as the docked mixer (MX-1); pre-existing, identical docked | low (pre-existing, not 5c) |
| B3 | Master meter | stereo pair, M S, "Out 1–2" | single peak bar with hold, no M/S/output label | pre-existing N7 from 5-review3, identical docked | low (pre-existing) |
| B4 | Peak hold | thin tick above the bar | white tick (dark tick in Light) on strip L/R and Master | none | — |
| B5 | Clip indicator | red top segment | latch bar under the meters turns red, stays lit after stop until clicked; bars red at ≥ 0 dBFS; Master red | board has no separate latch; behaviour matches docked | none |
| B6 | Meter height | meters ≈ 210 px of a 900 px board | 179 px in 900x600; 379 px in 1280x800 (grows with the window) | proportionate | none |
| B7 | Themes | Mirage only | Light: hot zone dark amber rgb(154,91,0), green rgb(26,143,80), readable on light strips; HC: bright zone colours, white hold ticks, white strip borders | consistent with the theme tokens | none |
| B8 | 125 % / 150 % | — | meters lit and fully inside the strips; at 150 % in 900x600 the strip column scrolls vertically (routing row below the fold) | scroll at 150 % is the pre-existing N6 | low (pre-existing) |
| B9 | Window chrome | — | title row "Music mixer — Untitled • Unsaved", Undo/Redo/Dock back; no menu row (pop-out convention signed in 5/5b) | unchanged | none |

## Table 2 — UX check (owner philosophy 2026-11-08)
| # | Question | Finding | Result / severity |
|---|---|---|---|
| U1 | Same reading as the docked mixer for the same audio (scale, colours, peak hold, clip latch) | L/R/RMS/Master identical to 0.01 dB; same zone classes and bar paint; hold tick at the same % (93 %); clip latch lights, counts (×1), survives stop, resets on click | pass |
| U2 | Flat when playback stops | bars and Master flat within 2.5 s; strip peak-hold ticks stay visible after stop (both windows), Master hold clears | pass; P3 low |
| U3 | No stale lit meter after re-open | closed while playing, stopped, re-opened: all bars and holds flat at first paint | pass |
| U4 | Honest UI | help says meters move like docked, peak/RMS/hold/clip, never the input level, stops within seconds when closed/minimised/hidden — matches the harness (no `inputPeak` in frames, relay stops on close: builder check 9/9). InfoTip says only that record arm/recorder/metronome/tuner are in the main window — still true; it does not mention meters (not needed now that they move) | pass; P5 low |
| U5 | 1366x768 usability | main window shows the slim "separate window / Dock back" placeholder, transport meter keeps moving; 900x600 pop-out shows all meters and controls without scrolling at 100 % | pass |
| U6 | Keyboard / focus | meters are not tab stops; order Undo, Redo, Dock back, All, Tracks, Narrow/wide, height buttons, Fader top, About (InfoTip), Select strip, pan, volume — same as the signed 5b order; clip latch is a button with an accessible name | pass |
| U7 | Help image | docs/help/music/images/mixer-own-window.png is the real playing shot (Audio 1 + Master lit) | pass |

## Low findings (no fix task; suggested for a later mixer polish task)
- P1 (B2) Strip meter style differs from MixerV2's single gradient bar — pre-existing MX-1 design, same docked.
- P2 (B3/N7) Master stereo meter + M/S + output label still missing — pre-existing.
- P3 (U2) Strip peak-hold ticks stay after stop until the next play (the hold only updates on new reports); Master's hold clears. Same in the docked mixer. Consider letting the strip hold time out after stop like Master.
- P4 (U1) After stop the pop-out's held value can differ by ~2 dB from the docked one (relay drops decaying frames at ≤ 30 Hz). Peak readout during play is identical. Cosmetic.
- P5 (U4) The InfoTip could add "Meters show the main window's playback levels" — optional; help already says it.
- P6 (B8/N6) 150 % in a 900x600 pop-out scrolls the strip column — pre-existing.

## MISSING items (with reason)
- Docked and pop-out mixer visible at the same time: not possible by design (popping out replaces the docked mixer with a placeholder). Parity measured sequentially with identical audio windows instead (U1).
- Several monitors / display changes while playing: one monitor here; the pop-out follows the shared rules (help says so).

## Result
Result: done (PASS). No high/medium differences → no 3454c1a fix task. Manager writes the SIGNOFF line.
