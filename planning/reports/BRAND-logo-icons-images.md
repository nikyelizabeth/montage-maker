# BRAND-logo-icons-images (-c)
Agent: claude
Result: done

## What
- CP1 (verified, no code change): Home Create cards already have icon tiles and kind badges; `scripts/fixture-demo.mjs` already writes 8 real ffmpeg cover JPGs; `planning/reports/fidelity/home.png` shows 8 recents with covers, none blank. Flag-gated tiles (Live/Image/Document) stay hidden until real.
- CP2: `planning/app/checks/brand-window-icon-shot.mjs` shoots the real app window and the packaged icon frames (png 16/24/32/64/128 and ico) -> `planning/reports/fidelity/brand-window-icons.png` (all decode; A4 tile, not the old play button). The native OS titlebar/taskbar cannot be captured over CDP: the packaged exe embeds `build/icon.ico` (electron-builder `win.icon`), and NSIS uses it for installer, uninstaller and header icon. Unpackaged dev runs show Electron's default icon (not changed).
- CP3: evidence = fidelity/brand-window-icons.png (mark sizes + ico + header lockup), fidelity/home.png (Home header). Login header covered by earlier ux-login-onboarding shots.
- Fix found by full test: `committed tokens.css equals the generated tokens` failed since bec8714f added `--wordmark-*-spacing` to tokens.css by hand. Added them to the generator (`src/shared/designTokens.ts`) and regenerated; tokens.css unchanged.

## Commits
- caf25dea CP2 harness shot (Claude); token-generator fix + this report in the final commit.

## Tests
- `npm run typecheck`: ok.
- Full `npm test` before the fix: tests 2846, pass 2844 (one more cancelled/other not failing), fail 1 (designTokens, above).
- After fix: designTokens + typographyScale + brandAssets 11/11 pass. `npm run build`: ok.
- Full suite was not re-run after the one-line generator change (only the three related files).

## Deviations
- Installer header/sidebar bitmaps not added: NSIS config uses the ico only; no sidebar art exists in the boards for it. Left as is.
- Side-by-side vs LogoOptical.png/LogoLockup.png PNG comparisons not generated as separate files; the single shot shows the icon frames only.
