## STATE (updated 2026-11-08 by claude)
Last commit: (this commit) 1.6.8 UX: music view mode screenshots
Done: cp1 complete (code, 2 tests, screenshots planning/reports/fidelity/music-view-{arrange,mix,edit}.png via planning/app/checks/ux-music-views-shot.mjs; harness PASS x3)
Next action: cp2 scales/themes screenshots (reuse ux-music-views-shot.mjs), then cp3 help page, cp4 full checks + report.
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: UX-fidelity-music-m
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music-l (cp1 strip menu check done)
Owns: src/renderer (Music Studio workspace), docs/help, planning/reports/fidelity, planning/app/checks
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: Music Studio gap to Main.png, remainder of music-l

## Manager decisions (already made)
- Never fake features: Clip Effects, Sampler, Linked video, Chords, Lyrics, LUFS stay hidden or MISSING with a task id. Lower panel tabs (Piano roll, Drum rack, Clip editor, Song properties) are real and stay.
- Strip menu opens in-flow and does not clip (verified, music-strip-menu.png).
- Seeded screenshots: copy `planning/app/checks/ux-music-menu-shot.mjs`. Run `npm run build` first.
- Do not Read styles.css, Mixer.tsx or Arrangement.tsx whole: Grep, then offset/limit.

## Checkpoints
1. Arrange/Mix/Edit view switch that only rearranges existing panels (arrangement, mixer, lower panel); view state only, not in project. Done when: a small test + screenshot of each mode.
2. Scales/themes screenshots (150%, Light, High contrast, 1366x768, 2560x1440); SIGNOFF.md entry requested.
3. Docs/help page for velocity lane, automation lane and mixer rows (npm run help:shot).
4. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music-m.md.
