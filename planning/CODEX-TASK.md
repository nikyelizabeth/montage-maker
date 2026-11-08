## STATE (updated 2026-11-07 by claude)
Last commit: see git log (1.6.8 UX: Mixer strip tools behind one menu)
Done: cp2 partial (strip menu for Details/Style/Note/Hide/Pin; typecheck ok; musicMixer+mixerIdentity+uiReachability 18/18)
Next action: follow-up 3444c9dcbaa-UX-fidelity-music-i.md (cp1 seed hook, cp2 INPUT/EFFECTS/EQ rows + faders, cp3-cp6)
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-fidelity-music-h
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-g (cp1 automation lane, commit 43801bae)
Owns: src/renderer (Music Studio mixer, bottom tabs), src/shared/music/automationLane.ts, docs/help, planning/reports/fidelity
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: Music Studio gap to Main.png, music-g cp2-cp6

## Manager decisions (already made)
- Never fake features: Linked video, Chords, Lyrics, Sampler tab, LUFS readouts stay hidden or MISSING with a task id.
- Automation lane is read-only (done in music-g cp1: src/shared/music/automationLane.ts, Arrangement.tsx; editing curves is a later task).
- The harness reads out/, so run `npm run build` before `planning/app/checks/ux-music-fidelity-shot.mjs`.
- The harness project has no automation curves: seed one curve (section.automation) in the harness check to get the cp1 screenshot.

## Checkpoints
1. Screenshot of the automation lane (seed a pan or volume curve in the harness check). Done when: PNG in planning/reports/fidelity.
2. Mixer strip layout: rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT, larger faders with meters, Details/Style/Note/Hide/Pin/Trim moved into a strip menu so strips no longer clip at the right edge. Done when: musicMixer, mixerIdentity, uiReachability pass; screenshot.
3. Bottom tabs (MIDI Editor / Clip Effects; Sampler/Song only if real) and Arrange/Mix/Edit switch. Done when: tests + screenshot.
4. Scales/themes screenshots (150%, Light, High contrast, 1366x768, 2560x1440), SIGNOFF.md entry requested.
5. Docs/help page for velocity lane and mixer rows (npm run help:shot).
6. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music.md.
