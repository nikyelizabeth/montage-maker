Status: queued
Model: sonnet
Id: UX-fidelity-music-e
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-d (cp1 transport row, cp2 headers committed: 81a6c82b, 2d48aa7f)
Owns: src/renderer (Music Studio arrangement, mixer, bottom tabs), docs/help, planning/reports/fidelity
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: finish the Music Studio gap to Main.png (remainder of music-d)

## Manager decisions (already made)
- Never fake features: Linked video, Chords, Lyrics, Sampler tab, LUFS readouts stay hidden or MISSING with a task id.
- Automation lane is read-only first: curves from src/shared/music/automation.ts drawn under the track.
- Transport is one wrapping row (loop in/out/toggle and fold now inside it); a screenshot still has to confirm it.
- Track headers: name + type on line one, controls on line two (compact lanes keep one line).

## Checkpoints
1. Screenshot of cp1/cp2 (default, mixer open) next to Main.png in planning/reports/fidelity/; fix visible header/transport differences. Done when: PNG exists, differences fixed or MISSING.
2. Read-only automation lane under tracks that have curves. Done when: arrangementView + a new small test pass, screenshot.
3. Mixer strip layout (horizontal rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT, large faders, Master right). Done when: musicMixer, mixerIdentity, uiReachability pass; screenshot.
4. Bottom tabs (MIDI Editor / Clip Effects, Sampler/Song only if real) and Arrange/Mix/Edit switch. Done when: tests + screenshot.
5. Scales/themes screenshots (150%, Light, High contrast, 1366x768, 2560x1440) and SIGNOFF.md entry requested.
6. Docs/help page for velocity lane and mixer rows (npm run help:shot).
7. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music.md.
