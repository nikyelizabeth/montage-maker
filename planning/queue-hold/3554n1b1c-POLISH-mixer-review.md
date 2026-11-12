# Task
Status: queued
Model: opus
Agents: claude-opus
Id: POLISH-mixer-review
Release: next private build (visual polish v5)
Lane: A
Size: medium
Depends: FIX-mixer-fader-alignment-overflow-review
Owns: src/renderer/src/components/music/Mixer.tsx, MixerPanel.tsx, MixerDrawer.tsx, strip CSS in styles.css, docs/help (new Music Video mixer page), tests, planning/app/checks, planning/reports
Must-not-touch: audio engine, gain/pan math, automation data, track-header sliders, planning/reports/fidelity/SIGNOFF.md, any test/ui baseline
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/mixerFaderLayout.test.ts; full npm test before the last commit (CSS); harness planning/app/checks/mixer-fader-alignment-d.mjs after npm run build.

# Goal
Low items left after UIREVIEW-FIX-mixer-fader-alignment-overflow-c and its fix (FIX-mixer-fader-alignment-overflow-review). Held per the review-loop cap; the manager re-queues it with visual polish v5. Reference: planning/designs/concept/MixerV2.png.

## Platform fit
- Reuses: music/Mixer strips, shared Fader/Slider, MixerPanel, shared Popover "?" pattern, tokens.
- Registers: nothing new. Specialised: none. New shared pattern: no.

## Checkpoints
1. **L1 Master position on the Music page**: Master pinned far right with a large gap (MV panel: adjacent). Make both surfaces place Master the same way. Done when: mixd-music-1366x768-mirage.png and the MV shot are Read and Master sits the same way on both.
2. **L2 MV full mixer panel covers the studio bar** (Music Video tab, Export cut at 1366x768). Start the floating panel below the studio bar. Done when: a 1366x768 shot shows the whole studio bar with the panel open; rect check panel.top >= studio bar bottom.
3. **L3 Music page at 125 % (700 px) / 150 % (768 px)**: names and dB/M/S scroll out of view. Compact strip mode or smaller fader minimum. Done when: mixc-music-1366x620-125 and 1366x768-150 shots show name, fader, dB and M/S without scrolling.
4. **L5 drawer fader undo per gesture**: `MixerDrawer` passes `onChange={(db) => s.onDb(clamp(db), true)}` with no `onEnd`; two drags may merge into one undo step. Pass an `onEnd` that closes the coalesce group. Done when: a unit test shows two drags = two undo steps.
5. **L6 drawer "Video audio" fader inert when muted** (`disabled: mix.panelsMute`), unlike music strips. Keep it adjustable while muted. Done when: harness drags the muted Video audio fader and the level changes, mute stays on.
6. **Remaining explanation paragraphs in the full mixer panel** (help-text rule): "Overlay videos are silent until…", "Background videos are silent unless…", "Group and master levels never change…" (MixerPanel.tsx). Move behind "?" popovers like the three done in the fix. Done when: HELP probe in the -d check finds none of them visible and each "?" opens its text.
7. **Help page**: no docs/help page covers the Music Video / Video mixer panel. Add docs/help/video/mixer.md with the listening volume, normalization and level-order texts (unchanged from the popovers) + a real shot; link it from docs/help/README.md. Done when: page exists, the shot is real, COVERAGE updated.
8. **HC keyboard focus ring on the MV panel strips**: the -d check proved the ring in HC on the Music page (same component) but on the MV panel the script focus was not :focus-visible after pointer clicks. Prove it with real keyboard input (CDP Input.dispatchKeyEvent Tab) or a keyboard walk. Done when: ring shown on the MV strip fader in HC with real Tab focus.
9. **L4 board-only rows** (GR, width, phase, VCAs, snapshot A/B, loudness from MixerV2): out of scope here; list in the report only, do not build.
10. Report planning/reports/POLISH-mixer-review.md with element | before | after | fixed and real output.

## Manager decisions (already made)
- Drawer keeps the compact 56 px rows with the shared Fader.
- Pop-out default is 900x560 (src/shared/windowPlacement.ts PANEL_SIZE.mixer); saved sizes win; do not change it again without a measured reason.
- Light strip names use 35 % track colour, High contrast plain --text (>= 4.5:1 measured); keep.
