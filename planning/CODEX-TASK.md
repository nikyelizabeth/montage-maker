## STATE (updated 2026-11-07 by claude)
Last commit: f6b7e3aa (this task's commit follows)
Done: cp1 (transport one row), cp2 (headers), Pan law overlap fix
Next action: run 3444c9dcb-UX-fidelity-music-g (automation lane, mixer rows, bottom tabs, scales, docs)
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-fidelity-music-f
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-e (cp1 evidence: planning/reports/fidelity/music.png)
Owns: src/renderer (Music Studio arrangement, mixer, bottom tabs), docs/help, planning/reports/fidelity
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: finish the Music Studio gap to Main.png (remainder of music-e)

## Manager decisions (already made)
- Never fake features: Linked video, Chords, Lyrics, Sampler tab, LUFS readouts stay hidden or MISSING with a task id.
- Automation lane read-only first (curves from src/shared/music/automation.ts).
- cp1 screenshot (music.png, 1440x900) shows the gaps below; they are the work list.

## Visible gaps found in cp1 (music.png, left = app, right = board)
- Transport: Loop in/out/off + fold checkbox still sit on their own rows under the transport (wraps); board has one slim row with large timecode, loop button, tempo/key block.
- Arrangement lanes are ~3 short rows because the mixer takes 38vh and transport/toolbar take the top half; track headers show "Au..." truncated, board shows name + type + M/S/R/FX/dB.
- Mixer strips are vertical stacks (Details/Style, Note, Hide/Pin, Trim, fader) that clip at the right edge, and the Pan law popover overlaps the Master strip; board has horizontal rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT, tall faders with meters, Master docked right.
- Bottom tabs (MIDI Editor / Clip Effects) and the Arrange/Mix/Edit switch are absent.

## Checkpoints
1. Collapse transport into one row (loop, fold inside) and give the arrangement the space (mixer collapsed by default or sized to the board). Done when: uiReachability + arrangementView pass; re-run `planning/app/checks/ux-music-fidelity-shot.mjs`, gaps closed or MISSING.
2. Track header width/truncation fix. Done when: arrangementView passes, screenshot.
3. Read-only automation lane under tracks that have curves. Done when: arrangementView + a new small test pass, screenshot.
4. Mixer strip layout (rows INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT, large faders, Master right, move Pan law into a menu so it cannot overlap). Done when: musicMixer, mixerIdentity, uiReachability pass; screenshot.
5. Bottom tabs (MIDI Editor / Clip Effects; Sampler/Song only if real) and Arrange/Mix/Edit switch. Done when: tests + screenshot.
6. Scales/themes screenshots (150%, Light, High contrast, 1366x768, 2560x1440), SIGNOFF.md entry requested.
7. Docs/help page for velocity lane and mixer rows (npm run help:shot).
8. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music.md.
