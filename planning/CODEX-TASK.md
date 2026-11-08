## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-fidelity-music-j cp1 slim strips)
Done: cp1 part (slim fixed-width strips)
Next action: follow-up 3444c9dcbaaaaa-UX-fidelity-music-k carries cp1 rest, cp2-cp5.
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-fidelity-music-j
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-i (cp1 automation screenshot)
Owns: src/renderer (Music Studio mixer, bottom tabs), docs/help, planning/reports/fidelity, planning/app/checks
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: Music Studio gap to Main.png, remainder of music-i (cp2-cp6)

## Manager decisions (already made)
- Never fake features: Linked video, Chords, Lyrics, Sampler tab, LUFS readouts stay hidden or MISSING with a task id.
- Strip menu (Details/Style/Note/Hide/Pin) is done (Mixer.tsx StripTools). The strip already has a rows list (`mixer-rows`: Input/Effects/EQ/Dyn/Sends/Pan/Out); the work is the visual match to the board, not new data.
- Automation seeding is solved WITHOUT a production hook: `planning/app/checks/ux-music-automation-shot.mjs` writes a project file with `section.automation`, opens it (app.open with music:true) and switches studio through the header menu ("Video" dropdown -> "Music Studio"). Reuse that pattern for other seeded screenshots.
- Run `npm run build` before any check (harness reads out/).

## Checkpoints
1. Mixer: compare music-automation.png (mixer region) with Main.png; larger faders with meters, rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT laid out like the board; open the strip menu in a screenshot to check it does not clip. Done when: musicMixer, mixerIdentity, uiReachability pass; screenshot.
2. Bottom tabs (MIDI Editor / Clip Effects; Sampler/Song only if real) and Arrange/Mix/Edit switch. Done when: tests + screenshot.
3. Scales/themes screenshots (150%, Light, High contrast, 1366x768, 2560x1440); SIGNOFF.md entry requested.
4. Docs/help page for velocity lane, automation lane and mixer rows (npm run help:shot).
5. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music.md.

## Manager stop (00:03 PT)
Do NOT create a follow-up queue file for this task. The remaining Music fidelity work is owned by planning/queue/3444d2..3444d7 (one region each). Finish what you are on, write the report, mark done.
