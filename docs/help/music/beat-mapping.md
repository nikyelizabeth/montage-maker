# Beat mapping

Build a tempo map from bar downbeat markers so a free-time recording stays where it is on the timeline while the musical grid (and musically anchored MIDI or loops) follows the performance. This is experimental: turn on **Beat mapping** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.13 release ships it.

![Beat mapping panel in Music Studio (Labs on)](images/beat-mapping-panel.png)

## Use it

1. Enable **Beat mapping** in Settings → Labs.
2. In Music Studio, open the lower panel **Song** (or **Clip**) tab. The Beat mapping panel appears only while the Labs flag is on.
3. Keep **bar 1 at sample 0** (project origin). Add markers for later bars at the sample where each downbeat falls in the recording.
4. Optional: **Alt-click** the arrangement ruler to place the next bar marker (or move a nearby marker). Bar 1 stays at sample 0.
5. Select an audio clip that already has analysis beats (or onsets) loaded in memory, then choose **Suggest from beats**. If Suggest is disabled, the panel states why (no clip, no analysis, or empty beats/onsets). Review the list, then **Apply tempo map** (visible at the top of the panel).
6. Apply replaces the project tempo map in **one undo step** (orphaned tempo ticks are cleared). Audio clips that use absolute sample positions stay put. MIDI and loops that follow musical time conform to the new map. Use **Undo (Music)** to restore the previous map.

Protected projects keep analysis encrypted; suggestions only use already-decoded analysis values in memory (never invent beats).

## Shortcuts

No dedicated global shortcut. Use Settings → Labs, then the Beat mapping panel. Arrangement: Alt-click the ruler to place or move a marker while Labs is on.

## Limits

Uses a constant time signature and step tempos between markers (no ramps). Bar 1 must sit at sample 0. Snap-to-transients is a separate Labs feature for edit snapping, not tempo mapping.
