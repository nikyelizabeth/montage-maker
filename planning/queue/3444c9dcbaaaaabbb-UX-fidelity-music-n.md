Status: queued
Model: sonnet
Id: UX-fidelity-music-n
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-fidelity-music-m (cp1 done)
Owns: src/renderer (Music Studio workspace), docs/help, planning/reports/fidelity, planning/app/checks
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

# Task: Music Studio remainder of music-m (cp2-cp4)

## Manager decisions (already made)
- cp1 (Arrange/Mix/Edit switch) is DONE and verified: commit 9b080430, shots music-view-{arrange,mix,edit}.png. Do not redo.
- Never fake features; reuse `planning/app/checks/ux-music-views-shot.mjs` for seeded shots. Run `npm run build` first.
- Do not Read styles.css, Mixer.tsx or Arrangement.tsx whole.

## Checkpoints
1. Scales/themes screenshots of the three modes (150%, Light, High contrast, 1366x768, 2560x1440); SIGNOFF.md entry requested. Done when: PNGs in planning/reports/fidelity and no clipped controls.
2. Docs/help page for view modes, velocity lane, automation lane and mixer rows (npm run help:shot). Done when: page exists and is linked.
3. Full `npm test`, `npm run build`, `npm run health:check`; report planning/reports/UX-fidelity-music-n.md.
