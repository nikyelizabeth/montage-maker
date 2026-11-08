## STATE (updated 2026-11-08 by claude)
Last commit: see git log (OPS music-l)
Done: cp1 strip menu check
Next action: follow-up 3444c9dcbaaaaabb-UX-fidelity-music-m carries the rest
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-fidelity-music-l
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-k (cp1 row order, commit a8cdecd4)
Owns: src/renderer (Music Studio mixer, bottom tabs), docs/help, planning/reports/fidelity, planning/app/checks
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: Music Studio gap to Main.png, remainder of music-k (cp2-cp5 plus menu screenshot)

## Manager decisions (already made)
- Never fake features: Linked video, Chords, Lyrics, Sampler tab, LUFS readouts stay hidden or MISSING with a task id.
- Strip order is done (name, tools menu, rows, trim, pan, fader+meter, M/S/lock). Strips are slim fixed-width columns; the Master strip stays at the right.
- Seeded screenshots: `planning/app/checks/ux-music-automation-shot.mjs`. Run `npm run build` first.
- Do not Read styles.css, Mixer.tsx or Arrangement.tsx whole: Grep, then offset/limit.

## Checkpoints
1. Open the strip menu in a seeded screenshot and check it does not clip. Done when: screenshot in planning/reports/fidelity/.
2. Bottom tabs (MIDI Editor / Clip Effects; Sampler/Song only if real) and Arrange/Mix/Edit switch. Done when: tests + screenshot.
3. Scales/themes screenshots (150%, Light, High contrast, 1366x768, 2560x1440); SIGNOFF.md entry requested.
4. Docs/help page for velocity lane, automation lane and mixer rows (npm run help:shot).
5. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music.md.
