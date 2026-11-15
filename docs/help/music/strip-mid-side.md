# Channel strip: mid/side, sidechain key and strip thumbnails

The parametric EQ, compressor and gate on a mixer strip can work on the whole stereo signal or on one part of it, the compressor and gate can listen to another track ([Duck music under a voice](#duck-music-under-a-voice)), and every EQ and dynamics row in **Effects on <track>** shows a small drawing of what it does.

## Strip thumbnails

![Effects on Audio 1 with three effects: Parametric EQ (flat line), Gate and Compressor (transfer curves); the compressor's drawing carries an S tag because it works on the side only](images/strip-thumbnails.png)

- **EQ rows** (parametric EQ): the EQ's response from 20 Hz (left) to 20 kHz (right), the middle line is 0 dB, top and bottom are +18 / -18 dB. It is the same curve the open editor draws.
- **Dynamics rows** (compressor, gate, limiter): the transfer curve, input level across, output level up, -60 to 0 dB. A straight diagonal means "no change"; the bend is the threshold.
- A bypassed effect draws its line in grey (the active ones keep the accent colour).
- A **K** in the top-left corner means a compressor or gate listens to another track's key (below).
- An **M** or **S** tag means the effect works on the mid or the side only (below). It sits in the bottom-right corner, or top-right when the curve ends at the bottom right (for example an EQ that cuts the highs), so it never hides the end of the curve.
- The drawings come from the settings, not from the sound playing: they show the shape, not a live meter.

## Stereo mode: stereo, mid only, side only

![The compressor editor in the Light theme with Stereo mode set to Side only, beside Detector](images/strip-stereo-mode.png)

**Stereo mode** is a segmented control in the parametric EQ, compressor and gate editors. From the keyboard, Tab moves to it and Left / Right picks a mode:

- **Stereo** (the default): both channels are processed together, as before.
- **Mid only**: only the part both channels share (mid = (left + right) / 2) is processed; the side passes unchanged.
- **Side only**: only the difference between the channels (side = (left - right) / 2) is processed; the mid passes unchanged.

In mid or side mode the effect's own detector listens to that part only. For example, a compressor on **Side only** reacts to the width of a mix, not to a loud centred vocal; a gate on **Side only** can close on a quiet stereo room while the centre keeps playing. A parametric EQ on **Side only** with a high-pass removes low end from the sides and keeps a mono bass untouched.

- Picking a mode is **one Undo step**. Changing the mode restarts the effect (its filters and gain reduction begin again), so it is a choice, not an automation lane.
- The gate's look-ahead delays both parts by the same amount, so the mid and side stay lined up.
- With **Key input** set to **External**, the detector listens to the key, and the mode chooses which part the gain change applies to.
- A project that uses a mid/side mode needs this version: an older version opens it read-only for that effect (it shows "Unavailable effect (made with a newer version)" and keeps your settings).

## Duck music under a voice

![Effects on Music in the Light theme: the compressor with Key input External and Key source Voice; its row drawing carries a K mark](images/strip-sidechain-key.png)

A compressor or gate can listen to **another track** instead of its own input (a "sidechain key"). The classic use: the music gets quieter while someone speaks, and comes back when they stop.

1. On the music track, open **Effects on <track>** and add a **Compressor** (or open the one you have).
2. In **Key source**, next to **Key input**, pick the voice track. Key input switches to **External** in the same step, so you hear it at once.
3. Set **Threshold** below the voice's level and a **Ratio** of 4:1 or more; **Release** sets how fast the music comes back.

- Picking a source (or **None**) is **one Undo step**: Ctrl Z takes the key away and Key input goes back to what it was.
- The key is what you hear from the source track: its level after its own effects and fader. A **muted** source, or one silenced by another track's solo, gives no key, so nothing is ducked.
- The row drawing shows a **K** in its top-left corner while the key plays; hover it to see the source's name.
- The list offers only tracks that can feed the key: not the track itself, not a folder, not the master, and not a track that this track already feeds (that would be a loop). A key that can no longer play (for example in a project file edited by hand) stays listed as **(not playing)** with the reason in the tooltip, and the effect keys from its own input until you pick again. Deleting the source track removes the key in the same step.
- The exported mix sounds exactly like playback, at any buffer size. When you **export stems**, the music stem is ducked just as in the full mix: the voice still drives the key, but it is not added to the music stem.
- Presets and tracks copied to another project do not carry a key (it names a track of this project).

## Measured accuracy

The engine's results are checked against the textbook values on every build (native test "strip core"): the EQ matches the cookbook response within 0.000001 dB, the compressor curve within 0.01 dB, the gate range and expander slope within 0.2 dB, and in mid or side mode the untouched part is unchanged to within 0.0000001 of full scale.

## Limits

- A key comes from another track's sound only: no key from a plug-in's sidechain bus, a recording input or the master.
- No live spectrum behind the EQ curve and no live gain-reduction reading on the meters yet (see [Built-in effects](effects.md#limits)).
- Music Studio is behind the development `musicStudio` flag.

See also [Built-in effects](effects.md).
