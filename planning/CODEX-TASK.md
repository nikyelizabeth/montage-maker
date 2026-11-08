## STATE (updated 2026-11-08 by claude)
Last commit: (this commit) 1.6.8 UX: Mixer strip rows moved under the name (UX-fidelity-music-k cp1 order)
Done: cp1 strip order (name, tools, rows, trim, pan, fader+meter, M/S/lock); typecheck ok, musicMixer/mixerIdentity/uiReachability 18/18 pass; strip-menu clip screenshot not taken
Next action: cp1 menu-clip screenshot, then cp2 bottom tabs, cp3 scales, cp4 help page, cp5 full checks and report
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: UX-fidelity-music-k
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-j (cp1 slim strips)
Owns: src/renderer (Music Studio mixer, bottom tabs), docs/help, planning/reports/fidelity, planning/app/checks
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: Music Studio gap to Main.png, remainder of music-j (cp1 rest, cp2-cp5)

## Manager decisions (already made)
- Never fake features: Linked video, Chords, Lyrics, Sampler tab, LUFS readouts stay hidden or MISSING with a task id.
- Strip menu is done. Strips are now fixed-width slim columns (`.mx-strip` 92px, 60px narrow; styles.css). The Master strip stays at the right.
- Seeded screenshots: `planning/app/checks/ux-music-automation-shot.mjs` (PNG planning/reports/fidelity/music-automation.png). Run `npm run build` first.

## Checkpoints
1. Mixer rest: order the strip like the board (name, rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT, then fader+meter, then M/S); open the strip menu in a screenshot and check it does not clip. Done when: musicMixer, mixerIdentity, uiReachability pass; screenshot.
2. Bottom tabs (MIDI Editor / Clip Effects; Sampler/Song only if real) and Arrange/Mix/Edit switch. Done when: tests + screenshot.
3. Scales/themes screenshots (150%, Light, High contrast, 1366x768, 2560x1440); SIGNOFF.md entry requested.
4. Docs/help page for velocity lane, automation lane and mixer rows (npm run help:shot).
5. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music.md.
