## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-music-arrangement-tracks-finish)
Done: cp1, cp2 (meter/FX hidden, no backing state), cp3, cp4
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-music-arrangement-tracks-finish
Release: 1.6.8
Lane: A
Size: small
Depends: UX-music-arrangement-tracks
Owns: Music Studio components (Arrangement, ArrangementLanes) + styles.css + planning/app/checks/ux-music-fidelity-shot.mjs
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
UX-music-arrangement-tracks cp1-cp3 are committed (option row in Tracks header, section ruler, filled clips, MIDI note bars). The evidence and finish steps remain.

## Checkpoints
1. `npm run build`, then fix the fidelity shot fixture (ux-music-fidelity-shot.mjs): create a music project with several tracks holding audio clips (generated WAV, isolated MM_DATA) and a MIDI clip with notes (section.midi.clips). Done when the 1440x900 shot shows the Tracks header, section ruler, coloured clips with titles, waveforms and note bars.
2. Track header: mini meter and FX button only if backed by real state (otherwise hidden, MISSING + task id in the report). Done when uiReachability passes.
3. Recompose planning/reports/fidelity/music.png (app left, Main.png right), tick the region in planning/roadmap/FIDELITY-GATE.md, `git add -f` planning files.
4. Full `npm test` and `npm run build` before the last commit.

## Manager decisions
- MIDI clips are drawn read-only in the arrangement (editing stays in the piano roll).
- Controls without a backing feature stay hidden.
