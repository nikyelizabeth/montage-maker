# Make a first audio song

This tutorial covers currently usable parts of J1: create a song, add existing audio, play/edit, basic balance, save/reopen and Mix as audio file (WAV/AIFF/FLAC/MP3 or stems). It does not complete mastering, MIDI instruments, artwork, protected-take placement or a synchronized music video.

1. Use an original/licence-free WAV you can keep in place. The repository benchmark marker WAV is suitable for checking steps, but is a synthetic tone, not a musical demo.
2. Choose **New Music Project** and create it. Open audio device setup if output is not ready.
3. Choose **Add audio…**. Play with **Space**. Select/move/trim the clip with Snap as needed; try Undo once to verify the change is reversible.
   **Switch the clip's Anchor (optional):** select the clip, open the lower panel **Clip** tab, and set **Anchor** to Absolute or Musical. The start time does not jump; only later tempo changes behave differently. Undo once with **Change clip anchor**. Details: [Anchors](../music-video/anchors.md).
4. Set basic track/Master gain and pan/mute/solo.
   **Add an EQ to a vocal:** on the vocal's mixer strip click the first empty effect row (–). In **Effects on <track>** choose **Parametric EQ** from **+ Insert**; its editor opens. Drag node **1** (a low shelf) down a few dB to thin the low end, or open **Presets ▾** and pick **Vocal presence (parametric)**. To compare, press **A** first (it turns to **B**, a copy), change the EQ, then press **B** while playing to hear the settings you started from again; press the effect's **●** to hear it bypassed. Each change is one Undo step; Mix as audio file uses the same EQ. See [built-in effects](../music/effects.md).
   **Optional — vocal chain or amp:** Tools › Plugins… → **Vocal chains** → **Apply** (Podcast / Rap / Singing / Voice-over) replaces that track’s built-in inserts in one undo step; or add **Amp** + **Cabinet** from **+ Insert**. See [Amp, cabinet and vocal chains](../music/amp-cabinet-vocal.md).
   **Optional — Mix assistant:** Mixer › Tools → **Mix assistant** (or Ctrl K). Pick a Target and **Apply suggestions** only when the box has real suggestions; this build may say analysis is not available yet. See [Mix assistant](../music/mix-assistant.md).
   **Optional — Audio quantize:** after Library analysis, right-click a plain Library audio clip → **Audio quantize…**, set Grid / Feel / Strength, **Apply** (one undo). See [Audio quantize](../music/audio-quantize.md).
   **Glue a drum bus and limit the master:** on the drums' strip (or a group strip the drum tracks feed, see **Add group**) click an empty effect row, choose **Compressor** from **+ Insert**, then **Presets ▾ › Drum bus glue**. Watch the transfer curve bend at the threshold; nudge **Threshold** down for more glue. The **GR** meter reads **–** for now: listen and compare with **A**/**B** instead. Then click an empty effect row on the **Master** strip, add **Limiter** and pick **Presets ▾ › Master limiter -1 dBTP** (Peak mode **True peak**, ceiling -1). Each step is one Undo step.
5. Save, close and reopen. Verify the clip, source and settings remain. Keep original audio files; ordinary imports reference them.
6. Use [Mix as audio file](../music/export-wav.md) (WAV, AIFF, FLAC, MP3 or stems), follow Jobs and listen/check the output. A saved unsupported-processing warning is a refusal, not a successful empty mix.

To record, follow [recording and recovery](../music/recording.md) with a real input and its stated limits. Prefer Keep recovered audio after interruption. Protected takes remain encrypted but cannot yet be placed; never convert to plaintext as a workaround.

Current three-level complexity is planned. See the real [starter screenshot](../music/basics.md) and [export-refusal screenshot](../music/export-wav.md). These are harness images, not a claim this entire tutorial passed a timed real-musician journey. Stage pass/time/hash/UX evidence is collected by the future J1 harness.
