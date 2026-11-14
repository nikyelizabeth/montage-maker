# Clip gain and gain envelopes

Shape how loud one audio clip is **before** track inserts and the fader. Scalar **Clip gain** (Inspector) sets a flat level for the whole clip. A **gain envelope** draws a volume curve over the clip with points; the curve moves with the clip when you move, trim or split it.

## Use it (always on)

1. Select an audio clip in Music Studio → Arrangement.
2. In the Inspector **Clip** tab, set **Clip gain (dB)** (−96…+24).
3. On the clip waveform: **Alt+click** creates a flat envelope at the click level. **Click** the line to add a point, **drag** a point to move it (snaps in time and to 0.1 dB), **Delete** removes the focused point, **double-click** clears the envelope.
4. Each gesture is **one Undo** step (“Edit clip gain envelope” / “Change clip gain”). Source media files are never rewritten.

Command Search (Ctrl K) finds **Remove clip gain envelope**. The Inspector shows the point count and **Remove envelope** while a clip has one.

Protected projects keep media encrypted; envelopes are project data only (no plaintext temp audio).

## Clip Gain Lane (Labs)

A dedicated **Clip Gain Lane** under the selected audio clip is experimental: turn on **Clip gain lane** under Settings → Labs (private-dev builds; off by default). Select an audio clip in Arrangement to show the lane under that clip. Same gestures and the same linear-in-gain curve as the waveform overlay; **Clear** removes the envelope in one undo step. The waveform overlay stays always-on.

## Curve rule (live = offline)

Between points the engine interpolates **linear gain** (not dB). Before the first point the first level holds; after the last point the last level holds. Playing level is `clipGain × envelope × fades`, then inserts and the track fader. Mix / bounce / consolidate use the same rule.

## Shortcuts

| Action | Where |
|---|---|
| Create envelope | Alt+click on clip waveform (or Labs lane) |
| Add / move / delete points | Click line / drag / Delete |
| Clear envelope | Double-click line or point; Inspector **Remove**; Ctrl K **Remove clip gain envelope** |

## Limits

- Up to 64 points per clip; levels −96…+12 dB on the envelope (scalar clip gain separately to +24 dB).
- Segment shape is linear in linear gain only (matches the audio engine). Other curve shapes need a future engine update.
- MIDI clips have no gain envelope.
