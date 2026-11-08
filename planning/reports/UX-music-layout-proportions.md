# UX-music-layout-proportions
Agent: claude
Result: partial

## What
- MusicWorkspace.tsx: new `.music-body` row = `.music-main` (arrangement, splitter, lower editor panel) + vertical splitter + `.music-dock` (Mixer, `docked` prop). Dock width persists (`mm.music.mixerDockWidth`, view state only), keyboard-resizable. Mix mode keeps the full-width mixer; Edit mode has no mixer.
- Audio status strip moved to a slim bottom bar; "Add audio…" / "Open device setup…" toolbar removed (still in menus and Ctrl K: commands music.addAudio, music.deviceSetup).
- Mixer.tsx: recorder, metronome, tuner now inside a `<details class="mixer-tools">` (open when not docked, collapsed when docked).
- styles.css: music layout block after `.music-status`.

## Tests
- typecheck ok; uiReachability 4 pass 0 fail; npm test: tests 2864, pass 2863, fail 0; build ok.
- Harness ux-music-fidelity-shot.mjs PASS; planning/reports/fidelity/music.png + music-app.png recomposed.

## Not done
- Counter digits ~30 px; editor tab labels MIDI Editor / Clip Effects / Sampler / Song (tabs are Piano roll / Drum rack / Clip editor / Song properties; Clip Effects not built); arrangement ~60% height; mixer strips are not yet the tall board-style vertical strips with vertical faders at full dock height.
No follow-up queue file written (a follow-up is the manager's call; see list above).
