# Beat mapping

Build a tempo map from bar downbeat markers so a free-time recording stays where it is on the timeline while the musical grid (and musically anchored MIDI or loops) follows the performance. This is experimental: turn on **Beat mapping** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.13 release ships it.

## Use it

1. Enable **Beat mapping** in Settings → Labs.
2. Open the Beat mapping panel (Music Studio — mounted when Labs is on; arrangement ruler wiring comes later).
3. Keep **bar 1 at sample 0** (project origin). Add markers for later bars at the sample where each downbeat falls in the recording.
4. Or choose **Suggest from beats** when the clip has analysis beats (or onsets). Review the list, then **Apply tempo map**.
5. Audio clips that use absolute sample positions stay put. MIDI and loops that follow musical time conform to the new map. Each Apply is one undo step once the panel is wired to the project.

Protected projects keep analysis encrypted; suggestions only use already-decoded analysis values in memory.

## Shortcuts

No dedicated global shortcut. Use Settings → Labs, then the Beat mapping panel.

## Limits

Phase 1 uses a constant time signature and step tempos between markers (no ramps). Bar 1 must sit at sample 0. Arrangement ruler click-to-place markers and full project apply are a later update. Snap-to-transients is a separate Labs feature for edit snapping, not tempo mapping.
