# FIX-mixer-fader-alignment-overflow-c
Agent: claude-opus
Result: done

## Journey status
Music Studio → Mix view and Music Video → Full mixer: no regression; the song's strips are now the same component and layout in the Music page, the Music Video full mixer, and the popped-out Mixer window. The bottom drawer level controls are the shared music `Fader`.

## What / why
Real-app proof for the -b change, plus fixing the overflow the proof found:
1. **Music Video full mixer leaves the window at 150 %** (panel x = -86 at 1366 px): `max-width/width` used `100vw`, which under the root zoom (the app's UI scale) is the unzoomed width. Probe `planning/app/checks/mixer-zoom-probe-c.mjs` measured `vw` → [-86, 1354] and `%` → [12, 1354] at 150 %. Now `calc(100% - 16px)`.
2. **Second short scroll box in the full mixer** hid the song strips' dB readouts, M/S row and outputs under the faders (base `.mixer` rule `max-height: min(38vh, 560px)`). In the panel (which already scrolls) the song mixer now takes its full height; strips still scroll sideways.
3. **Pop-out**: `MixerBody` (ViewPanels) now shows the same song `Mixer` (`MixerPanel windowed combined`) when the project has a readable song with tracks, and binds the track commands for that window (as `MixerBody2`). Found while checking: the sticky Master card drew over the panel's sticky header when scrolled → header `z-index: 5`.
4. **Drawer strips** (`MixerDrawer`): the level control is the shared music `Fader` (horizontal, the same control as the strips/track headers) instead of the separate `ui/Fields` range slider; thumb in the strip's tone; locked/muted-out strips are `inert` + dimmed. Values clamp to each model's existing range (video -40..+12 dB, song MIN_GAIN_DB..+12); the gain math is unchanged.

## Checkpoint 3 decision (Codex decision, evidence-based)
The drawer strips are **not** full `music/Mixer` strips: a music strip is ~400 px tall (name, inserts, sends, pan, fader, dB, M/S/R, output: see `mixc-sbs-*.png`), and the drawer is a 56 px row under the timeline that AdvancedView adds to the timeline height. Full strips there would push the timeline off a 768 px screen. Instead the drawer reuses the shared strip **controls** (`Fader` from `music/Strip`, same `mu-toggle t-mute` M), and its "Full mixer…" button opens the full `music/Mixer` strips. Platform fit: reuses `music/Strip` Fader + `music/Mixer`; no new shared pattern.

## Changed
- `src/renderer/src/components/MixerDrawer.tsx`: shared `Fader`, per-strip range clamp, `data-testid="mixer-drawer-strip"`.
- `src/renderer/src/components/ViewPanels.tsx`: pop-out shows the song `Mixer` + `useTrackCommands`.
- `src/renderer/src/styles.css`: mixer panel width in `%`, song mixer full height in the panel, header above sticky Master, drawer fader styling.
- `test/mixerFaderLayout.test.ts`: guard for the drawer Fader and the pop-out song strips.
- `planning/app/checks/mixer-fader-alignment-c.mjs` (rect test), `planning/app/checks/mixer-zoom-probe-c.mjs` (CSS probe), `docs/MAP.md` regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/mixerFaderLayout.test.ts`: tests 5, pass 5, fail 0.
- `npm run typecheck`: clean.
- `npm test` (full): tests 3674, pass 3671, fail 0, skipped 3.
- `npm run build`: ok. `npm run docs:map:check`: stale → `npm run docs:map` regenerated (1638 files).

## In-app harness (`node planning/app/checks/mixer-fader-alignment-c.mjs`, temp copy of f1.montage.json + 6-track song; final run: `DONE all PASS`, 88 checks)
Per size (1366x768, 1920x1080, 1366x620 → the window is clamped to 1366x700 by the app's minimum height) × scale (100/125/150 % root zoom) × theme (Mirage, Light):
- Music page Mix: 7 fader tracks (6 strips + Master), every track inside its strip, every thumb inside its track, inside the visible area after scrolling the fader into view; fader tops spread 0 px, bottoms spread 0 px. PASS 18/18.
- Music Video full mixer song strips: same, plus panel inside the window (150 % at 1366: x 12..1354, was -86) and no second vertical scroll box with the M/S row reachable. PASS 18/18 + 18/18.
- Drawer: 9 strips, all use the shared fader, thumb inside each strip. PASS 18/18.
- Mute ON (first strip) in Music and Music Video at each size: aligned, PASS 6/6.
- Pop-out Mixer window (1366x768 run): 7 song strips, aligned, header not covered. PASS 2/2.
Before the fixes the first run had 9 FAIL (Music Video panel at 150 % outside the window; pop-out/Music scroll areas measured against the window instead of the visible clip, corrected in the check).

### Shots (all Read)
- Side-by-side Music vs Music Video (same project, same size): `planning/app/shots/mixc-sbs-1366x768-100.png`, `mixc-sbs-1366x768-150.png`, `mixc-sbs-1366x620-125.png`, `mixc-sbs-1920x1080-light.png`; mute on: `mixc-sbs-1366x768-mute.png`.
- Pop-out: `planning/app/shots/mixc-popout-1366x768.png`.
- Per combination: `planning/app/shots/mixc-{music,mv}-<size>-<scale>-<theme>[-mute].png`.

| element | Music page | Music Video full mixer | result |
|---|---|---|---|
| strip set | Kick..Pads + Master | same | same |
| fader rows | aligned, thumbs inside | aligned, thumbs inside | fixed (was cut by inner scroll box) |
| dB / M S R lock / output | visible | visible | fixed (were hidden under the fold) |
| mute ON | red M | red M (strip + drawer) | same |
| strip width | wide (page) | narrower (960 px panel) | by design, panel width |
| 150 % at 1366 | mixer scrolls vertically (transport takes the top) | panel inside window | fixed (was off-screen left) |
| pop-out header | — | header above sticky Master | fixed |

## Not done / follow-ups
- Pop-out Mixer window opens at 520x320 (`PANEL_SIZE.mixer`, `src/shared/workspace.ts`, outside this task's Owns): usable (scrolls), but small for the song strips. Proposal for a later task: a larger default for `mixer` when the project has a song.
- 1366x620 cannot be reached: the app's minimum window height is 700.
- Music page at 150 % on a 768 px screen: the mixer area scrolls (faders reachable, nothing clipped); fitting it without scrolling needs a compact strip mode (not in scope).

## Deviations
- Rect test run directly with `node planning/app/checks/...` (the manager's allowed form) instead of `planning/hw.ps1`.
- UI scale applied as root `style.zoom` (exactly what `appearance.ts` does for uiScale) instead of changing the stored setting.
