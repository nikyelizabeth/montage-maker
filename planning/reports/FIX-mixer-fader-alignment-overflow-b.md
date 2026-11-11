# FIX-mixer-fader-alignment-overflow-b
Agent: Claude
Result: partial

## What / why
Checkpoint 2: the Music Video "full mixer" (`MixerPanel`, opened by the drawer's "Full mixer…") now mounts the SAME `music/Mixer` component as the Music page for the song's tracks (section "Song mix", `data-testid="mixer-song"`), with the panel widened (`.mixer-panel.with-song`, up to 960 px) so the strips fit. Only in the Music Video studio with `musicStudio` on and a readable music section that has tracks. The video-only sections (video sound, sources, overlays, backgrounds, EQ, loudness) are kept, not removed: they edit the video project model, which `music/Mixer` (a MusicSection view) cannot show.

## Changed
- `src/renderer/src/components/MixerPanel.tsx`: `combined` prop, renders `<Mixer section={song} />`.
- `src/renderer/src/App.tsx` (mixer mount only): passes `combined`.
- `src/renderer/src/styles.css`: `.mixer-panel.with-song:not(.windowed)` width.
- `test/mixerFaderLayout.test.ts`: static guard that both pages mount `Mixer`.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/mixerFaderLayout.test.ts`: tests 4, pass 4, fail 0.
- `npm run typecheck`: clean.
- `npm test` (full): tests 3668, pass 3665, fail 0, skipped 3.

## Not done
- Checkpoint 1 / manager items 2-3: no real-app harness run (rect test at 1366x768, 1920x1080, 1366x620, 100/125/150%, side-by-side Music vs Music Video shots, mute on/off). This unattended session cannot run `planning/hw.ps1` / the harness (powershell -File not allowed). Not verified in the real app.
- The popped-out mixer window (`ViewPanels.tsx`) and the bottom drawer strips (`MixerDrawer`) are unchanged; the drawer still has its own strip implementation.
- Follow-up: `planning/queue/3554n1b-FIX-mixer-fader-alignment-overflow-c.md`.
