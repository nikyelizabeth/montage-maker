# Task

Status: queued
Model: opus
Agents: claude-opus
Id: V5-ARCH-B2-song-bar-polish
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review
Owns: src/shared/headerLayout.ts, src/shared/studioRegistry.ts, src/renderer/src/styles.css (Music Video preview-tools rules only), src/renderer/src/components/PreviewPlayer.tsx, src/renderer/src/components/AddPanelButton.tsx, test/studioRegistry.test.ts, test/headerLayout.test.ts, planning/app/checks/arch-b2-song-bar.mjs, planning/reports/V5-ARCH-B2-song-bar-polish.md
Must-not-touch: Video studio bar and preview (G2: no-song parity test must stay exact), native/, baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Visual polish v5 for the Music Video studio bar and preview toolbar with a song loaded. These items were left after the last ARCH-B2 review round (planning/reports/UIREVIEW-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review.md, items #5 and #6 medium, plus lows). The review-loop cap applies, so they wait here until the manager re-queues them.

## Platform fit
- Reuses: studioBarLayout / HEADER_WIDTHS, the Music Video descriptor hideOrder, the shared icon-btn pattern.
- Registers: nothing new.
- Specialised: Music Video only (`.advanced[data-studio='combined']`, `song` input).
- Tests: studioRegistry/headerLayout unit tests and the arch-b2-song-bar harness.
- New shared pattern? No. If a real icon is needed for Draw/Add panel, it goes in the shared icon set first.

## Checkpoints
1. **Timecode fits at 1440 with a song.** Tighten the song-case budget in `studioBarLayout` so that at 1440x900 TIMECODE stays on when it fits. In the review shots about 155 px of bar sits empty and the timecode block is 129 px. Use measured widths; keep a safety margin so Export, More and AI never clip. **Done when** arch-b2-song-bar at 1440 gives `timecode on, clipped [], overflowX false` in mirage/light/hc, 1366 still has no clipping, and the no-song parity test still passes.
2. **Compact Draw panel / Add panel icons.**
   - Replace the CSS glyphs ⬚/⊞ with clear icons that are readable in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, HC). Use the shared icon set, or an `aria-hidden` icon span rendered by the component, not `::before` content.
   - The accessible names stay exactly "Add panel" and "Draw panel".
   - Replace the selector `.preview-tools > button[aria-pressed]:not(.icon-btn)` with an explicit class.
   - **Done when** the harness reads the accessible names, each button exposes exactly that name (no glyph prefix), and 1100x768 shots in light and hc show the icons clearly.
3. **Scale check.** Run arch-b2-song-bar at 125 % and 150 % (smallest window). **Done when** the preview toolbar is one line or gives way cleanly (no clipped or wrapped labels).
4. Optional low items:
   - Add a bar-counter route when BAR|BEAT|TICK gives way, for example a More entry next to the timecode one.
   - Rename the harness "1024x768" rows to 1100 (the app's minWidth).
5. Report + CODEX-LOG line + UIREVIEW not required (polish v5 batch review by manager).

## Manager decisions (made by the reviewer, UIREVIEW-FIX-ARCH-B2)
- Music Video only; Video's preview toolbar belongs to its B3 migration.
- No Protected-tier change: Export video, the estimate chip and AI stay in the bar.
- Accessible names and tooltips stay as they are; only the visual glyph changes.
