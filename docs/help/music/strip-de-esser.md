# Channel strip: de-esser, saturation and strip presets

The channel strip's last pieces: a **De-esser** that tames sharp "s" and "t" sounds, the **Saturation** effect for warmth and drive, and presets that save a whole strip at once.

## De-esser

Add it from **Add insert** in **Effects on <track>** (pick **De-esser**, or one of its presets: **Voice de-ess**, **Bright voice de-ess**, **Gentle wideband de-ess**). Put it after the EQ and before a compressor on a voice track.

| Control | What it does |
|---|---|
| **Frequency** (2–12 kHz) | Where the sibilance starts. The de-esser listens only to the sound above this frequency. |
| **Threshold** (-60–0 dB) | How loud the sound above the frequency may get. Whatever goes over it is turned down. |
| **Range** (0–24 dB) | The most it ever turns down, so it never swallows a word. |
| **Release** (10–500 ms) | How fast it lets go after the "s". It reacts within half a millisecond. |
| **Mode** | **Split** turns down only the highs from the frequency up (the voice's body stays as it is). **Wideband** turns the whole signal down while the "s" is there, which sounds more natural on some voices. |
| **Listen** (under **Detector**) | On: you hear only what the de-esser detects. Move **Frequency** until you hear mostly the "s" sounds, then switch Listen off. |

![Effects on Voice in the Light theme: the De-esser editor with Frequency 6 kHz, Threshold -30 dB, Range 6 dB, Release 60 ms, Mode Split, Listen off under Detector, the line above the knobs saying what it does and the GR meter on the right](images/strip-de-esser.png)

The line above the knobs says what the settings do, for example "Cuts the highs above 6 kHz by up to 6.0 dB when they pass -30.0 dB". The **GR** meter beside it shows how much the de-esser is cutting right now: watch it jump on the "s" sounds while you set **Threshold** and **Range**. It reads **–** while the audio engine sends no reading. On the mixer strip the effect shows as **De-ess**.

Keyboard: **Tab** moves through the controls, **Left/Right** picks Split or Wideband, **Space** turns Listen on or off.

- Every pick or knob gesture is **one Undo step**. Frequency, Threshold, Range and Release can be automated.
- Below the threshold the de-esser leaves the sound exactly as it is (bit for bit), and it adds no delay.
- Playback and export sound the same at any buffer size.
- A project with a de-esser needs this version. An older version opens it with the effect shown as "Unavailable effect (made with a newer version)" and keeps your settings; the project file is backed up automatically before the first save that adds one.

## Saturation

**Saturation** (Soft clip, Tape, Tube, Hard clip) adds warmth or drive; its presets are **Gentle warmth**, **Tape glue** and **Drive guitar**. **Oversampling** 2x, 4x or 8x keeps the highs clean at strong drive (8x is the cleanest on hot material and costs the most CPU) and adds a short delay that the mixer compensates. See [Built-in effects](effects.md).

## Strip presets

To reuse a whole strip (fader, pan, effects including the de-esser and saturation, plug-ins, sends and output), save it as a **strip preset**: see [Track and strip presets](track-presets.md). Applying one is a single Undo step. Presets belong to your profile; on a protected profile they are stored encrypted, and plug-in settings from a protected project are never written to disk in the clear.

## Measured accuracy

Checked on every build (native test "de-esser"): a signal below the threshold comes out identical to the input, a loud 8 kHz tone in Wideband mode is turned down by the Range within 0.5 dB, in Split mode a 300 Hz tone next to a loud 9 kHz tone keeps its level within 0.1 dB while the 9 kHz part drops by 4–7 dB with a 6 dB range, and Listen passes 9 kHz while a 300 Hz tone is more than 80 dB down.

## Limits

- No mid/side or sidechain key on the de-esser.
- Music Studio is behind the development `musicStudio` flag.
