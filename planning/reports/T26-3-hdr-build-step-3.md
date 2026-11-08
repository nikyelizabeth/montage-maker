Task: T26-3-hdr-build-step-3 (plan task 3 = A3) · Result: partial (code, tests and commit done; the in-app thumbnail check could not run)

Changes:
- `src/main/thumbs.ts`: shared `plainKey`/`protectedKey`; HDR/BT.2020 videos use `|tm1` keys from the already-known colour (meta cache / Library index, no probing); frame is `scale=320:-2,<toSdr>`; `forgetThumbnail` deletes both key variants.
- `src/renderer/src/components/Thumb.tsx`: URL cache keyed by `file` + `#hdr`, so an item found to be HDR by the lazy re-probe re-requests its thumbnail.
- `src/main/splitVideo.ts` (new, pure): `matchHdr`. Split precise cut of an HDR source keeps HDR for HEVC (10-bit, tags, x265 params, HDR10 params for PQ), ProRes, VP9 (profile 2) and 10-bit H.264; otherwise `tonemap`.
- `src/main/split.ts`: `matchVideo(..., color)`; `toSdr` after trim and before fades when tone-mapping; export-format outputs of an HDR source are tone-mapped; `probeSplitSource` sets `SplitSource.color` for HDR only. Fast (copy) path unchanged.
- `src/shared/split.ts`: `SplitSource.color?`.
- `src/main/convert.ts`: `toSdr` prefix on video-to-MP4, GIF-to-MP4, resize and the video-to-GIF graph; HDR skips the CUDA path.
- `src/main/hdr.ts`: `toSdrPrefix`, `hdrTagArgs`, `x265HdrParams`.
- `test/hdrKeep.test.ts` (new, 5 tests); `docs/HANDOFF.md` (Completed + Verification log); plan "Changes during build" A3.

Commits: e88fd9f HDR: plan task 3: thumbnails, Split/Trim policy and Convert tone-map HDR sources

Checks: typecheck clean · `npm test` 521/521 pass (5 new) · `npm run build` OK.
SDR unchanged: SDR sources never reach `matchHdr`; `toSdrPrefix`/`previewKeySuffix` are empty for SDR and the existing goldens (`sdrGolden`) still pass. Thumbnail and Convert SDR key and argument strings are not covered by an automated test (those modules reach Electron or the image worker).

Agent findings: none consulted (not asked for; not the plan's last task).

Deviations / open questions:
- Split logic lives in the new `splitVideo.ts` because `split.ts` can't be loaded by `node --test`.
- Split policy resolved as plan §2.1: keep HDR where the encoder can, else tone-map. Export-format outputs (8-bit SDR until B) tone-map. BT.2020 SDR is left as is by Split. If the product owner wanted "always SDR" for Split, that is a one-line change in `matchHdr`.
- NVENC HEVC keeps colour tags but not HDR10 static metadata (plan risk 2).
- Convert now probes every video/GIF source once for its colour (one extra ffprobe call).
- `git status` shows `.claude/agents/senior-engineer.md`, `.claude/commands/next.md` and `CLAUDE.md` as modified; I did not touch them and did not commit them.

In-app checks: none run. `node planning/app/t26-3-make.mjs` (makes a tiny HLG clip) was refused by the unattended permission mode on three attempts (`node …`, `node ./…`, plain form); `start.ps1`/`stop.ps1` ran fine. Check script ready: `planning/app/checks/t26-3-thumb.js` (screenshot `planning/app/shots/t26-3-thumb.png`).

Manual checks needed:
- Run `node planning/app/t26-3-make.mjs`, start the test instance, run `node planning/app/cdp.mjs planning/app/checks/t26-3-thumb.js planning/app/shots/t26-3-thumb.png`: the centre pixel should be about 128 grey, not washed out.
- In the app: add an iPhone/HLG clip, check its Library thumbnail and "HDR" badge; Split/Trim precise cut to the same format (the result should still probe as HLG/PQ); Convert to MP4 (the colours should match the SDR thumbnail).
