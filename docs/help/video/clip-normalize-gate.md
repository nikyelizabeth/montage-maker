# Clip loudness normalize and noise gate

Bring one video clip’s own sound to a loudness target, or silence quiet noise between words, without rewriting the media file.

## Normalize loudness

1. Select a video clip that has sound on the Video or Music Video timeline.
2. In the clip inspector (**Masking, sound and crop**), choose a target (−14 / −16 / −23 LUFS) and press **Normalize loudness**.
3. Mirage measures the trimmed source with the same EBU R128 (`ebur128`) path as the Mixer, then writes a **gain** so that clip hits the target (at most +20 dB boost). The file on disk is unchanged.
4. Trim, slip or change the clip’s length clears the stored measurement — press **Normalize loudness** again after you reshape the clip.

Ctrl K: **Normalize clip loudness**.

## Noise gate

1. With a video clip selected, tick **Noise gate** in the same inspector group (or Ctrl K **Clip noise gate on/off**).
2. Adjust **Threshold**, **Attack** and **Release** if you need to. Defaults suit dialogue beds.
3. Sound below the threshold is turned down by up to 24 dB; sound above it passes unchanged. **Attack** is how fast the gate opens, **Release** how long it waits to close after the sound drops.
4. The gate runs on the offline preview and export path only (after the clip is trimmed to length, before EQ and volume). The real-time Music Studio engine is unchanged.

## Preview and export

Preview and export share the same gain number and the same gate settings. What you hear in the preview is a real gate: quiet noise drops and louder sound passes, at the same threshold as the export. The export uses FFmpeg’s gate, which opens and closes a little more softly, so the very start and end of a word can sound slightly different between preview and export; the level of the noise between words is the same. Mix-level **Normalize loudness** in the Mixer still applies after every clip is summed.

## Screenshots

![Clip normalize and gate — Mirage](images/ce-clip-normalize-mirage-1366x768.png)
![Clip normalize and gate — Light](images/ce-clip-normalize-light-1366x768.png)
![Clip normalize and gate — High contrast](images/ce-clip-normalize-hc-1366x768.png)
