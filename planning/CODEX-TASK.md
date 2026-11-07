## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (1.6.8 DAW-UI-polish-b cp1-3)
Done: cp1 (npm run harness:shot -- --size WxH --scale N, clip check, 1280x800 + 3840x2160 pass), cp2 (scale 1/1.5/2 shots, no text clipped), cp3 (docs/help/music/images/daw-mixer-polish.png in basics.md), cp4 (design note, Music surfaces setting Mirage/Studio Dark/Hardware; dawSurfaces + appearance 35/35, typecheck clean)
Next action: cp5 full npm test + npm run build, then set DAW-UI-polish report Result: done, report, CODEX-LOG line, Status done. Known open: at 200% / 1280x800 the sticky In/Out row and number band overlay the M/S/L toggles until the mixer is scrolled.
Failing: none
Files in progress (uncommitted): none (planning/CODEX-TASK.md was already modified on entry)

Status: ready
Model: sonnet
Id: DAW-UI-polish-b
Release: 1.6.8
Lane: A
Size: medium
Depends: DAW-UI-polish
Owns: src/renderer (music workspace), test/, planning/app/checks, docs/help, docs/spec, package.json (scripts only)
Must-not-touch: native/, src/main (read-only), video workspace visuals

## Goal
Finish DAW-UI-polish checkpoint 5 and the identity items left from 3444 (see planning/reports/DAW-UI-polish.md).

## Checkpoints
1. Add an npm script that runs the daw-mixer-polish harness check at a given size (no env-var form). Done when: shots at 1280x800 and 3840x2160 show readable labels, no clipped controls.
2. DPI pass at 100/150/200% via the harness; fix any clipping. Done when: three shots attached and no clipped control.
3. `npm run help:shot` refreshes music help images (track heights, lower panel, mixer). Done when: images updated in docs/help/music/images and referenced in basics.md.
4. Design note docs/spec/2026-11-07-daw-visual-identity.md and the theme setting Mirage / Studio Dark / Hardware (tokens only, no new colours outside the palette). Done when: appearance + dawSurfaces tests pass for each variant.
5. Full `npm test` and `npm run build` once; set DAW-UI-polish report Result: done.

## Manager decisions
- Effects and Sampler lower-panel tabs stay omitted until those editors exist (no fakes).
- Counter display (OFL font, off-switch) is a separate follow-up if checkpoint 4 uses more than a medium task.


Manager 2026-11-07 05:23 PT: renamed from 3444b so it runs before the design-system tasks. For the size/DPI harness shots, add an npm script that takes the size as an argument (e.g. npm run harness:shot -- --size 3840x2160 --scale 2) instead of an env-var prefix; npm run * is allowed unattended. Effects/Sampler lower-panel tabs: correct to omit until those editors exist; register them via the 3435f3 panel registry later.


Visual targets updated 2026-11-07 05:28 PT: Main.dc.html v2 (Music) and VideoEditor.dc.html v2 (Video) on the concept canvas: real waveforms with transients and per-frame filmstrips, section colour bands and song-energy overlay behind tracks, inline take/automation lanes, inspector + mixer drawer layout. Build the visual layer now; smart features (suggested cuts, transcript, ducking, chord detection etc.) are planned for 1.6.12 (roadmap/ADDENDUM-COMBINED-MUSIC-VIDEO-2026-11-07.md) - leave clean extension points, do not fake data.
