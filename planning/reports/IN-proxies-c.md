# IN-proxies-c — reel and start timecode in the proxy binding
Agent: Claude
Result: done

## What
- `src/shared/ingest/proxyBinding.ts`: new pure `parseReelTc(tagMaps)` (case-insensitive `reel_name` / `timecode`; format tags first, then video, then other streams such as tmcd; TC validated HH:MM:SS:FF or ;FF; malformed dropped; reel capped at 64 chars).
- `src/main/ffmpeg.ts`: `ProbeInfo` gains optional `reel` / `tcStart`, filled by `probeLocal` via `parseReelTc`.
- `src/shared/library.ts`: `Asset` gains optional `reel` / `tcStart` (additive; stored in the domain index, so encrypted when the domain is).
- `src/main/library/prepare.ts` `readDetails`: copies them from the probe for video/audio assets, plain and protected alike (images unchanged); cleared when the file no longer states them. `bindingMetaFor` already forwards them.

## Tests
- `npm run typecheck`: clean.
- `test/ingest-proxies.test.ts`: 7 pass, 0 fail (new `parseReelTc` test covers present / absent / malformed / source order).
- `test/library.test.ts`, `library-prep.test.ts`, `library-protect.test.ts`: 28 pass, 0 fail.

## Decisions / deviations
- Offload-folder reel not used (per task). `recordProxyBinding` still refuses protected paths (untouched).
- No test exercises a real ffprobe; the probe wiring is covered by typecheck and the pure parse test only.
- Not run: full `npm test` / build (not the last commit of a stage; checks kept minimal per rules).
