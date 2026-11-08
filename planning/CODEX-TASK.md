## STATE (updated 2026-11-08 by claude)
Last commit: 3f2407ca (cp1 commit follows this file's commit)
Done: cp1 (automation lane screenshot via seeded project file)
Next action: cp2-cp6 moved to queue/3444c9dcbaaa-UX-fidelity-music-j.md
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-fidelity-music-i
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-h (cp2 strip menu)
Owns: src/renderer (Music Studio mixer, bottom tabs, one test-only seeding path), src/shared/music/automationLane.ts, docs/help, planning/reports/fidelity, planning/app/checks
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: Music Studio gap to Main.png, remainder of music-h

## Manager decisions (already made)
- Never fake features: Linked video, Chords, Lyrics, Sampler tab, LUFS readouts stay hidden or MISSING with a task id.
- Strip menu (Details/Style/Note/Hide/Pin in a "â‹¯" <details>) is done in music-h (Mixer.tsx StripTools).
- Harness has no way to put an automation curve in the section (no store hook). Decision: seed it through the app's own music command path (musicCommand) from the check if an op exists; otherwise add a hook active only when MM_TEST_WINDOW_SIZE / test env is set. Never ship it enabled in production.
- Run `npm run build` before `planning/app/checks/ux-music-fidelity-shot.mjs` (harness reads out/).

## Checkpoints
1. Seed one pan/volume curve in the harness; PNG of the automation lane in planning/reports/fidelity. Done when: PNG exists and arrangementView passes.
2. Mixer rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT and larger faders with meters; open the strip menu in a screenshot to check it does not clip. Done when: musicMixer, mixerIdentity, uiReachability pass; screenshot.
3. Bottom tabs (MIDI Editor / Clip Effects; Sampler/Song only if real) and Arrange/Mix/Edit switch. Done when: tests + screenshot.
4. Scales/themes screenshots (150%, Light, High contrast, 1366x768, 2560x1440), SIGNOFF.md entry requested.
5. Docs/help page for velocity lane and mixer rows (npm run help:shot).
6. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music.md.
