## STATE (updated 2026-11-07 by claude)
Last commit: (cp1 commit below)
Done: cp1 (read-only automation lane: src/shared/music/automationLane.ts, Arrangement.tsx, test in arrangementView.test.ts; typecheck ok, arrangementView 10/10; no screenshot: harness project has no automation curves)
Next action: cp2 mixer strip layout (rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT, strip menu).
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: UX-fidelity-music-g
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-f (cp1/cp2 + Pan law fix; planning/reports/fidelity/music.png)
Owns: src/renderer (Music Studio arrangement, mixer, bottom tabs), docs/help, planning/reports/fidelity
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: remainder of the Music Studio gap to Main.png (music-f cp3-cp8)

## Manager decisions (already made)
- Never fake features: Linked video, Chords, Lyrics, Sampler tab, LUFS readouts stay hidden or MISSING with a task id.
- Automation lane read-only first (curves from src/shared/music/automation.ts).
- Done in music-f: transport in one slim row (compact CSS, label "Fold to scale"), track headers show name + type, Pan law kept inside the Master strip (CSS only). The harness reads out/, so run `npm run build` before `planning/app/checks/ux-music-fidelity-shot.mjs`.

## Checkpoints
1. Read-only automation lane under tracks that have curves. Done when: arrangementView + a new small test pass, screenshot.
2. Mixer strip layout: rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT, larger faders with meters, Details/Style/Note/Hide/Pin/Trim moved into a strip menu so strips no longer clip at the right edge. Done when: musicMixer, mixerIdentity, uiReachability pass; screenshot.
3. Bottom tabs (MIDI Editor / Clip Effects; Sampler/Song only if real) and Arrange/Mix/Edit switch. Done when: tests + screenshot.
4. Scales/themes screenshots (150%, Light, High contrast, 1366x768, 2560x1440), SIGNOFF.md entry requested.
5. Docs/help page for velocity lane and mixer rows (npm run help:shot).
6. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music.md.
