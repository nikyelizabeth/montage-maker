Task: DAW-B7d3d-import-waveform · Result: partial (everything works in the in-app check except Library drag, which was not exercised; contentHash not computed)

Commit: c2d81b8 "DAW 1.6.5: DAW-B7d3d: music.sources ..." (20 files). Full details are in planning/REPORT.md (same content; this copy is a summary because the copy command was refused in unattended mode).

Summary:
- `music.sources` (optional list in the music section, validated with caps), `MediaRef` kind `music`, `addClip` with `source` in one undo step; video media/audio untouched.
- `music.addAudio` registered and wired: pickFiles('audio') -> audio:playback:import -> source + clip at the playhead; OS/Library drop on lanes.
- Debounced `audio:playback:sync` with `sectionRefs`; waveform lanes from the peak cache (visible window only); output meter.
- Checks: typecheck clean; full npm test green; test:native 37/37; build OK; in-app check passed (import, waveform, play + meter, ruler locate, loop wrap; shots b7d3d-*.png).
- Open: contentHash not computed; Library drag and real Explorer drag unverified; missing-file clips not marked in the UI; two undo steps when a track must be created.
