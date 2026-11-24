# Expression maps

On a MIDI or instrument track in Music Studio, an **expression map** picks articulations (for example Sustain or Staccato), optional **keyswitches**, **layered output notes**, and **CC** values applied while that articulation is active. Edits are one Undo step (“Change expression map”). Music Studio is still labelled in development.

Expression maps are a **playback transform**: they change what is sent to the instrument host. Clip notes are never rewritten. They are MIDI/CC on the instrument host — **not** ARA / Melodyne.

## Use it

1. Select a MIDI or instrument track in Music Studio.
2. Open the Inspector → **Expression map**.
3. Choose **Add articulation**. Rename it in **Articulation name** (up to 64 characters). The **Active articulation** list shows those names.
4. Optionally set a **Keyswitch note** (None, or a MIDI note shown as name and number). The keyswitch plays once when the active articulation changes — not once per repeated or arpeggiated note.
5. Use **Add layered note** for pitch offsets (−48…48 semitones, not zero) stacked on every note while that articulation is active (at most 4).
6. Use **Add CC** for controller number/value pairs sent with each note (at most 8 per articulation).
7. Set **Active articulation**, or choose None so notes pass through unchanged.

An unreadable saved map is kept as-is and bypassed; you can **Remove expression map** if needed. Protected projects keep the map with the music section; no plaintext media paths appear here.

## Shortcuts

No dedicated Expression map shortcut. Use the Music Inspector on an instrument/MIDI track.

## Limits and what comes later

- Exclusive articulation **groups**, notation-style editors, and vendor articulation SDKs are not in this build.
- Live and offline playback both apply the map through the instrument score path; baking articulations into clips is not offered.
- At most 64 articulations; name length 64; layered notes and CC caps as above.

## Interface levels

Expression map controls are the same in Music Studio (development). Quick / Standard / Pro do not hide articulations or rewrite clips.

## Evidence

Harness paused (2026-11-23): component tests cover add, rename, layered notes, CC, remove, and undo. No Expression map app screenshots until the harness returns.
