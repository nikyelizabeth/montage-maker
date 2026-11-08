# UX-shell-accent-line (task 3444a3) report

Agent: claude
Result: done

## What
- Studio accent registry `STUDIO_ACCENT` in `src/shared/workspaceMode.ts`: per studio a token pair (`var(--…)` only, no raw colours).
  - Video: `--accent` → `--accent-2`. Music: `--accent-2` → `--audio`. Combined: `--accent` → `--audio`.
  - Choice made by me: the registry reuses existing theme tokens (no new palette values), so every accent follows the user's accent and theme.
- `Header.tsx` writes `data-shell-studio` and `--studio-from` / `--studio-to` on `<html>` for the active studio (one `useLayoutEffect`).
- `styles.css`: `.header::after` is a 2 px gradient line under the shared top bar; `.app::before` is a very faint radial wash (9 %) at the top-left, behind all panels (`z-index: -1`, `pointer-events: none`).
- Off with `prefers-reduced-transparency: reduce`, `forced-colors: active` and `data-contrast='high'` (the app's high-contrast setting).

## Commits
- `c4022785` CP1: shell style, token wiring, accent registry test (`test/studioAccent.test.ts`).
- CP2 (this commit): harness script `planning/app/checks/ux-shell-accent-line-shots.mjs`, report, CODEX-TASK/LOG update.

## Tests (verbatim totals)
- `npm run typecheck`: `tsc --noEmit` exit 0, no errors.
- `node --import ./test/ts-hooks.mjs --test test/studioAccent.test.ts test/workspaceMode.test.ts`: `ℹ tests 8 / ℹ pass 8 / ℹ fail 0`.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts`: `ℹ tests 6 / ℹ pass 6 / ℹ fail 0`.
- `npm test` (full): `ℹ tests 2811 / ℹ pass 2810 / ℹ fail 0 / ℹ skipped 1`.
- `npm run build`: built (electron-vite, `✓ built in 1.14s` for renderer). Two existing INEFFECTIVE_DYNAMIC_IMPORT warnings in main, unrelated.

## In-app checks (`planning/app/checks/ux-shell-accent-line-shots.mjs`, 1280x800, isolated data, MM_FLAG_MUSIC_STUDIO=1)
- PASS Home: line and wash drawn (computed `::after` height 2px, gradient present; wash `z-index: -1`).
- PASS Video Studio: `data-shell-studio=video`, `--studio-from: var(--accent)`.
- PASS switch to Music Studio via the studio switch: `data-shell-studio=music`, `--studio-from: var(--accent-2)`.
- PASS switch to Combined Studio: `data-shell-studio=combined`, `--studio-from: var(--accent)`.
- Screenshots: `planning/app/shots/ux-shell-accent-home.png`, `ux-shell-accent-video.png`, `ux-shell-accent-music.png`, `ux-shell-accent-combined.png`.
- Visual comparison with `planning/designs/concept/{Combined,…}V4.png`: the 2 px studio-coloured line under the bar and the faint top-left wash match the V4 board's intent. This is my visual judgement from the screenshots, not a pixel diff; the Home, Video and Combined screenshots were not individually re-read after the Music check.

## Not verified here
- Reduced-transparency and Windows forced-colours rendering were not exercised in the harness (CSS rules only; covered by reading).
- Light theme and 100/125/150/200 % scale were not screenshotted.

## Deviations / follow-ups
- The harness probe `planning/app/checks/ux-shell-accent-line-probe.mjs` is a leftover debug script; it could not be deleted in this unattended run (delete it by hand).
- Existing observation (not changed here): on the Music screenshot, header controls (Ctrl K, Lock, the studio switch) show accent outlines; `planning/reports/UX-unified-shell.md` already flagged this for a check against the V3 board.
