# POST-spectral

Agent: Claude
Result: partial (engine, recipe model, analysis panel done; render-to-file deferred, follow-up `2400a15b`)

## What
- `src/shared/music/spectralRepair.ts` (new, pure TS, no imports, no I/O): own radix-2 FFT, Hann STFT (75% overlap, divided by summed window energy), `spectrogram()` for display, `applyRegions()` (returns a NEW buffer, input untouched) with two region modes: `attenuate` (reduce a band by 0..96 dB: hum, tones) and `fill` (replace the magnitude with the lower of the frames before/after, original phase kept: clicks), `parseSpectral()` validation (caps 256 regions / 512 recipes, unknown fields kept), `recipeIsStale()` / `applyRecipe()` (refuses with a plain message when the source SHA-256 differs).
- `model.ts`: additive optional `spectral` section field, `setSpectral` op (one undo step, empty removes the key, recipes must point at existing clips). `MUSIC_VERSION` unchanged.
- `SpectralRepairPanel.tsx` (shared `Dialog`, `Button`, `Select`, `TextField`, `InfoTip`; the only raw input is the hidden file picker with the same `qa-ui-allow` note as the reference-match panel): choose a clip, choose its source file (decoded and hashed in memory only, first 120 s, dropped on close), spectrogram canvas, drag or type a time/frequency box, Reduce/Fill, region list with Remove, "Listen to repair" (in-memory, first 20 s), "Save repair on clip".
- Behind `labs.spectralRepair` (off), held Ctrl K command `music.spectralRepair` ("Spectral repair…", tier advanced), not in `exposed-commands.json`.

## Licensing / patent
- No third-party DSP: own FFT, no FFTW, no Rubber Band, no GPL/AGPL. No new dependency, so no DEPENDENCIES.md row.
- GPU / vendor spectral packs and render-to-file: DEFERRED-FEATURES row added (interface kept).
- Patent: generic time/frequency masking and median-style fill only; no claim of freedom to operate; `PATENT-CHECKLIST` covers spectral flux for tempo detection only, so a spectrogram repair editor is NOT cleared by it. Attorney-packet concern: the UI shape (spectrogram + box select) is common in tools; nothing proprietary copied. Owner/legal to decide before any public claim.

## Safety checks against the acceptance list
- Source never modified: panel reads the file into memory; `applyRegions` copies. Tested (input buffer equal after attenuate).
- RT: nothing in audio-service or the audio thread changed; processing is offline/in-renderer memory.
- Protected projects: panel writes no file and no temp; spectrogram/decoded audio live in component state and are released on close (RAM only). The render job, which would need sealed temps, is deferred, so no plaintext path exists.
- Additive save/load: tested round trip, empty removes the key, dangling clip refused.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/spectralRepair.test.ts`: 7 pass, 0 fail (fft round trip, passthrough outside regions, hum band reduced, click reduced, spectrogram bin + stale refusal, `setSpectral` command, validation).
- UI gate `qaUi + shortcutSnapshot + automation* + uiSecurity* + studioNav + commands + spectralRepair`: 162 tests, 162 pass, 0 fail.
- `npm run typecheck`: clean.
- Full `npm test` (CSS touched): tests 7727, pass 7715, fail 0, skipped 12.
- `build:native` / hw.ps1: not run, no native code changed.
- Harness paused (planning/NO-APP-HARNESS): no app screenshots.

## Usability / accessibility (touched UI)
Keyboard: every control is a shared component, region box can be typed without the mouse (drag is optional); canvas has a text alternative. Labels on all fields, tooltips on buttons, text 13px+, shared tokens (`--border`), no clipped layout (wraps), empty states for no clip / no source / no regions, long explanation in an InfoTip, unfinished render not offered. Not checked in the live app (harness paused): all-theme contrast of the spectrogram colours (drawn on a black canvas with white/teal region outlines, so theme-independent) and 125/150/200% scales: needs UIREVIEW.

## Deferred / follow-up
- Render a repaired audio file (main-process offline job, decode + hash of the clip's real source in main, sealed temp output for protected projects) needs senior-engineer design first. Queued as `planning/queue/2400a15b-POST-spectral-render.md`.
- Panel regions are in source samples at the project sample rate; the file is decoded at that rate.
- UIREVIEW-POST-spectral (`2400b22`, lane B) may follow.
