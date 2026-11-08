# Report

Task: T26-1-hdr-build-step-1 · Result: partial (code, tests and commit done; two plan items deferred to A2, see Deviations)

## Changes
- `src/main/hdr.ts` (new): `colorOf`, `isHdr`, `needsConversion`, `toSdr` (zscale linear `npl=203` → `tonemap=mobius:desat=0` → BT.709, ends untagged via `setparams`), `TONEMAP_VERSION`, `segmentKeyPart`, `previewKeySuffix`, `needsColorProbe`, `hdrField`.
- `src/shared/color.ts` (new): `ColorInfo`, `Transfer`, `COLOR_VERSION`.
- `src/main/ffmpeg.ts`: `probeMedia` returns `color` (one local/decrypted copy for stream, PQ first-frame and duration fallback); `hdrFilters()` capability check.
- `src/main/metaCache.ts`: `color`/`colorV` on entries, `metaColors()`.
- `src/main/scan.ts`, `src/main/render.ts` (`checkInputs` returns `colors`; re-probes old video/GIF entries once): fill colour and `MediaItem.hdr`.
- Planning contexts take a required `colors` map: `render.ts` (`planScene`, `BatchHooks`, `DescribeContext`, `sampleBatch`), `bgSegments.ts` (`BgContext`), `jobs.ts`, `benchmark.ts`, `estimate.ts` (from `metaColors()`).
- Library: `shared/library.ts` (`Asset.color/colorV`, `stepsNeeded` re-runs only `meta` for videos without `colorV`), `library/prepare.ts` (stores colour), `renderer/store/library.ts` (`hdr` on added items).
- `shared/types.ts` (`MediaItem.hdr`), `MediaLibrary.tsx` ("HDR" on the card badge).
- Tests: `test/hdr.test.ts` (new, 8), `test/sdrGolden.test.ts` + `test/golden/sdr-output.json` (new), `test/bgSegments.test.ts` and `test/library-prep.test.ts` (fixtures updated for the new fields).
- Docs: HANDOFF (Completed, Verification log), plan ("Changes during build").

## Commits
- `338a147` HDR: plan task 1: detection, tone-map chain, colour probe and cache (SDR output unchanged)

## Checks
- `npm run typecheck`: clean.
- `npm test`: 510/510 pass (includes the untracked, uncommitted `test/hdrSpike.test.ts`, which I left alone).
- `npm run build`: OK.
- Real-FFmpeg test: PQ and HLG grey/red patches through `toSdr` land within 8/255 of the SDR values; today's `format=yuv420p` chain is at least 12 off (so the test fails on the old chain). Tone-mapped output encodes untagged like an SDR encode.

## Agent findings
None consulted (the `qa-engineer` review belongs to the plan's last task).

## Deviations / open questions
- **SDR goldens are partial.** `render.ts` and `encoders.ts` can't be loaded by `node --test` (they reach the bundler-only image-worker import), so the golden covers background keys/jobs and the framing, join and shaped graphs only. Segment keys, `frameGraph`, encoder arguments, proxy and thumbnail keys are not captured yet. Suggest A2 starts by splitting the pure parts out and capturing those goldens before changing any builder. Builders are untouched in A1, so SDR output is unchanged.
- `ColorInfo` gained `dvNoBase` (profile 5); key helpers treat BT.2020 SDR like HDR; `needsColorProbe` lives in `hdr.ts` (metaCache pulls in Electron). Noted in the plan under "Changes during build".
- Once an updated build runs, every existing Library video goes through the `meta` step once (lazy, by design).

## In-app checks
None. The badge needs an HDR clip added through the UI; not driven in this run.

## Manual checks needed
- Add an HDR phone clip (HLG or HDR10) and an ordinary clip: the HDR one's card shows "video HDR" with a tooltip; the ordinary one is unchanged.
- Rescan an existing folder of videos: it should still finish normally (first rescan probes video files once more).
