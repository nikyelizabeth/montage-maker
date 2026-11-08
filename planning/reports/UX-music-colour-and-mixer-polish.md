# UX-music-colour-and-mixer-polish
Agent: Claude
Result: done

## Done
1. Arrangement clips: waveform ink is now a lighter tint (45% toward white) of each clip's own track colour (`--clip-tint`): ArrangementLanes.tsx ClipWave and Canvases.tsx WaveformClip. Clip fill and MIDI note bars already used the track tint.
2. Mixer: name chip at the bottom of every strip now falls back to the track slot colour when the track has no custom colour (Mixer.tsx StripName). Stereo meters beside the fader already existed (StripMeters). The height slider, Fader top and Narrow strips controls moved into a "..." menu (details/summary, opens downward); docked header reads "MIXER · DOCKED RIGHT · DRAG TO RESIZE" on one row. Non-docked mixer keeps the controls inline (display: contents).
3. Transport: BARS|BEATS, TIME and BPM digits 30 px Share Tech Mono, equal 52 px min height (styles.css).
4. Bottom editor: default state was already open; the fidelity check no longer collapses it and selects the Keys track, so the shot shows the MIDI clip.
5. Shot: planning/reports/fidelity/music-app.png and music.png (1440x900).

## Tests
- `npm run typecheck`: clean.
- `npm run build`: ok.
- `npm test`: tests 2864, pass 2863, fail 0.
- `planning/hw.ps1 check planning/app/checks/ux-music-fidelity-shot.mjs`: PASS mixer open (clips 9, midi 1, strips 4, 1440x900); PASS side-by-side written.

## Not done
- Header title row still shows a separate "docked right · drag to resize" label above the mixer (existing); not removed.
