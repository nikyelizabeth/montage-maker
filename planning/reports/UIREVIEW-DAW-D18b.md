# UIREVIEW-DAW-D18b — Music Mix view, MIDI/instrument mixer strip

Agent: claude-opus
Date: 2026-11-09
Result: done
Verdict: **PASS** (no high or medium differences; low items listed below, no fix task queued)

## Journey status
J1 musician, stage "Mix": an instrument (MIDI) track now has a working strip on the Mix page (fader, dB entry, pan, M/S, lock). No journey stage regressed in the evidence shot. The builder's journey check results (daw-d18-journey 44/44, --protected 48/48) were not re-run here; this is an image-and-code review.

## What I read
- Boards: `planning/designs/concept/MixerV1.png` (Prophet = instrument strip), `planning/designs/concept/MixerV2.png` (same strips plus GR/width/phase rows).
- App shots: `planning/app/shots/daw-d18b-midi-strip.png` (1366x768, mirage) and `docs/help/music/images/mixer-instrument-strip.png`. They are the same image.
- Builder table: `planning/reports/DAW-D18b.md` "UI self-check".
- Code (read only): `src/renderer/src/components/music/Mixer.tsx` TrackStrip (lines 428-497): chips, sends area, toggles, lock tooltip, routing hidden for `INSTRUMENT_HOST_TRACK_TYPES`.
- Help: `docs/help/music/basics.md` lines 21-27 (instrument strip text + shot alt text).
- No new harness run. The task lists one as optional, and the evidence shot already covers the 1366x768 mirage case. Light/HC themes were not shot for this strip: **untested**, not claimed.

## Standing owner rules (checked in the shot)
| Rule | Result |
|---|---|
| Menu row File Edit View Media AI Tools Window Help | present |
| "Music Video" naming (tab row Video / Music / Music Video) | present, no "Combined" |
| AI button in brand gradient + estimate chip before Export | AI button present; "Est. mix: 1–2 s" chip present |
| Single page selector on the left (studio pill) | present; Arrange/Mix/Edit pages on the right are the existing studio-bar pages, not a second studio selector |
| Brand A1 mark + MONTAGE MIRAGE wordmark | present |
| Honest UI: no control that does nothing | holds: arm, trim, output select and sends editor are absent (not shown disabled) on the instrument strip; the model refuses them |
| Tokens/typography | strip uses the same shared TrackStrip, Button, Fader, PanKnob, ValueEntry as the audio strips; no one-off styles seen |

## Difference table (board Prophet strip vs app "MIDI notes" strip)
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Strip frame, coloured top band, name | coloured band + name | blue band + "MIDI notes" | matches (name is the track name) | — |
| Insert chips | "Chorus" + 2 em-dashes | 3 "–" placeholders | no inserts on instrument tracks yet; same look as an audio strip without inserts | low (MISSING, stated reason) |
| SENDS area | caption + one send bar | caption only, empty | instrument tracks cannot send yet; area kept so faders line up with the row | low (MISSING, stated reason) |
| Pan knob | coloured knob | knob in track colour | matches | — |
| Fader + meters | tall fader, single meter left of fader | shorter fader, stereo meters right of fader | same as every app strip; whole-mixer styling belongs to 3554n (1.6.10) | low (out of scope) |
| dB readout | "-8.0" | "-6.0 dB" | lines up with the audio strips at the same level (fader caps at the same y for -6 dB) | — |
| M / S | present | present | matches | — |
| R (record arm) | present | absent | intentional (task text and Manager decision: MIDI is recorded with the transport's record button) | — (decision) |
| Lock | not on board | icon button | shared owner-approved strip control (MX-1b2) | — |
| Output label | "Master" | "Master" | matches; truthful (instrument output goes to Master in 1.6.9) | — |
| Strip menu "⋯" | not on board | below M/S | shared strip control; for instrument strips it holds pan entry, style, note, hide, pin (no routing) | — |
| Mixer chrome (Tracks/Buses/FX returns/VCAs filter, Show inserts·sends·I/O, Snapshot A/B, VCA row, loudness readout) | present | partly (All/Tracks, Narrow/wide) | existing mixer, not this task; queued as 3554n | low (out of scope) |

## MISSING items (with the stated reason)
- Insert chips on instrument strips: instrument tracks have no inserts yet (model refuses them). Feature matrix lists them as not available.
- Send bars on instrument strips: sends from instrument tracks are not supported in 1.6.9 (model refuses).
- Record arm on instrument strips: intentional (Manager decision), not a gap.
- Output select on instrument strips: output fixed to Master in 1.6.9 (Manager decision).

## UX check (owner philosophy 2026-11-08)
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | none: one fader, one pan knob + one exact pan entry in the strip menu (two access points to the same command, allowed) | — |
| Look-alike buttons with different behaviour | strip lock icon (locks one strip) vs the top-bar "Lock" button (locks the app). Different shape (icon only vs icon + label), different place; acceptable | low |
| Priority tier | Primary: fader, dB, M/S, pan knob. Secondary: lock. Advanced: exact pan, style, note, hide, pin in "⋯". Matches the audio strips | — |
| Lock tooltip | code shows the instrument variant: "Locked: fader, pan, mute and solo cannot change. Click to unlock." Trim, record arm, output and sends are no longer named for instrument strips. Fixed by the builder | — |
| Empty SENDS area on a strip that cannot send | caption "Sends" with nothing below; hover title says "MIDI notes has no sends", which suggests sends could be added. Not false, but "Sends from instrument tracks are not available yet" would be more honest. Same caption on audio strips without sends keeps the row aligned | low |
| Next step obvious | the strip itself has no path to the piano roll now that the "piano roll below" box is gone. Edit page is one click away in the studio bar, so the next step is still clear | low |
| 1366x768 usability | 5 strips + master fit with room; faders, dB, M/S, output fully visible above Add group / Add return; nothing behind the status bars | — |
| Keyboard/focus | all strip controls are `Button`/`button`/ValueEntry with aria-labels (mute/solo/lock named with the track); dB entry is reachable by Enter. Focus ring not shot: **untested** | low |
| Help page | basics.md has the instrument-strip paragraph and the real shot; alt text matches the image (MIDI strip at -6 dB, M, S, lock, no R) | — |

## Low items (no fix task; for the 3554n mixer fidelity pass or a later DAW task)
1. Instrument strip SENDS hover title: say sends are not available on instrument tracks yet, instead of "has no sends".
2. Light / high-contrast shots of the instrument strip were not taken by the builder or here; add them to the 3554n mixer pass.
3. Optional: an "Edit notes" entry in the instrument strip's "⋯" menu that opens the Edit page.

## Commits
See CODEX-LOG.md line for UIREVIEW-DAW-D18b (report-only commit).

## Follow-ups
None queued (verdict PASS). Manager writes the SIGNOFF line.
