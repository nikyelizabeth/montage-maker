# Channel strip: mid/side and strip thumbnails

The parametric EQ, compressor and gate on a mixer strip can work on the whole stereo signal or on one part of it, and every EQ and dynamics row in **Effects on <track>** shows a small drawing of what it does.

## Strip thumbnails

![Effects on Audio 1 with three effects: Parametric EQ (flat line), Gate and Compressor (transfer curves); the compressor's drawing carries an S tag because it works on the side only](images/strip-thumbnails.png)

- **EQ rows** (parametric EQ): the EQ's response from 20 Hz (left) to 20 kHz (right), the middle line is 0 dB, top and bottom are +18 / -18 dB. It is the same curve the open editor draws.
- **Dynamics rows** (compressor, gate, limiter): the transfer curve, input level across, output level up, -60 to 0 dB. A straight diagonal means "no change"; the bend is the threshold.
- A bypassed effect draws its line in grey (the active ones keep the accent colour).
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

## Measured accuracy

The engine's results are checked against the textbook values on every build (native test "strip core"): the EQ matches the cookbook response within 0.000001 dB, the compressor curve within 0.01 dB, the gate range and expander slope within 0.2 dB, and in mid or side mode the untouched part is unchanged to within 0.0000001 of full scale.

## Limits

- **External key input has no source to pick yet.** The compressor and gate accept a key signal and duck correctly when one arrives (tested in the engine), but choosing which track feeds the key is not in the app yet; with **External** and nothing connected, the effect keys from its own input.
- No live spectrum behind the EQ curve and no live gain-reduction reading on the meters yet (see [Built-in effects](effects.md#limits)).
- Music Studio is behind the development `musicStudio` flag.

See also [Built-in effects](effects.md).
