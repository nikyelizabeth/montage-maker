# FIX-music-bar-export-estimate-chip
Agent: Claude
Result: done

## What / why
The Music studio bar (Header.tsx `musicBar`) had no export-estimate chip; owner rule says every studio bar with an export shows one. Added the chip between the name block and the page tabs, wrapped in the same `.studio-estimate` span (data-testid `studio-estimate`) as the Video bar.

- `src/shared/music/mixEstimate.ts` (new, pure): `estimateMixdown(section)` = arrangementEnd (same span as "Mix as WAV") / sampleRate x [1/40, 1/10] + 1 s start-up. No measured render factor exists yet, so this is a deliberately wide rough range (Codex decision: fixed factors rather than a video estimate; to be replaced by measured data later). Null when nothing to render.
- `src/renderer/src/components/music/MusicToolbarEstimate.tsx` (new): chip using the shared `Button` (kind ghost + `.estimate-btn`, so no raw-control lint entry) and the Video chip's tooltip pattern. Label `Est. mix: <range>`, short form `~<range>` below 1100 px; `Est. mix: —` when empty. Click runs `music.exportWav` (opens Mix as WAV dialog).
- `Header.tsx`: imports and renders it in `musicBar` only. Video/Music Video bars, native/, project format untouched.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/music-mix-estimate.test.ts`: 2 pass, 0 fail.
- `npm run typecheck`: clean. `npm run build`: ok.
- `npm test`: tests 2996, pass 2995, fail 0, skipped 1.

## In-app checks
`hw.ps1 check planning/app/checks/ux-music-bar-shot-1366.mjs`: 8/8 passed (music bar not clipped in light, hc, mirage; combined and video bars unchanged). I read ux-music-bar-music-1366x768.png (mirage) and ux-music-bar-music-light-1366x768.png: chip "Est. mix: —" is visible left of Arrange/Mix/Edit, nothing clipped. The hc shot was not re-read after the final Button change (the harness clipping check for hc passed).

## qa:ui (`--only=1366x768@100`, foreground)
First run flagged `[high] lint: one-off controls` for the raw button in my new file: fixed by using shared Button; second run no lint failure. Remaining 33 visual FAILs are on every page (home, library, settings, player...) in all three themes, i.e. pages with no music bar; they pre-date this change (stale baselines on this machine) so I did NOT refresh any baseline and left them as found. Report: planning/reports/qa-ui-1.6.8.md. 1920x1080@150 was not run.

## Not done / follow-ups
- Music baselines were not refreshed (no clean pass to compare against; diffs are whole-screen drift). A manager-signed baseline refresh task should cover it.
- Estimate uses fixed factors; replace with a measured mixdown factor when render timing is recorded.
- Dirty unrelated files already present on entry (planning shots, control-allowlist.json, deleted reports) were not committed.
