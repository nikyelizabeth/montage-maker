# SEC-scratch-intermediates-composites-bg-impl
Agent: Claude
Result: partial (cp1 and cp4 done, cp2 and cp3 recorded as measured exceptions; follow-up 3706id)

## What changed
Touched modules: `src/main/render.ts` (encodeBgPiece, prepareSegments, joinBackground, bgSealable, BgSeal), `docs/SECURITY.md`, `test/bgSealed.test.ts`, `docs/MAP.md` (regenerated).

1. **cp1 done.** A protected export (mmenc-writable FFmpeg) writes background pieces, transition pieces, stacked layers and multi-piece joins as per-run sealed scratch files (`bgSeal`, map plain-cache-path to sealed path). Joins use `sealedConcatFilter`. Compose, stacks, transitions and slice pads read them as ordinary `-i` scratch paths (`localArgs` opens them as `mmenc:`); after the backgrounds are made, the scene plans (`sc.bg`, `sc.pbg`) and the segment pads point at the sealed files. Nothing is reused across runs and no plain `bg_*` file is written to the cache. The backgrounds fall back as one unit to plain restricted cache files when a plan has a piped photo, overlay presets, a masked background transition, or a join of over 100 pieces.
2. **cp2 not implemented, measured exception.** Scene composites are encoded in the export's own codec and stream-copied into the output. The concat filter re-encodes, so the output would be a second lossy generation (test shows framemd5 differs from the copy-join). The manager text assumed the FFV1 path would be equal; that holds for FFV1 intermediates (bg, lanes) but not for the final-codec composites. SECURITY.md exception text replaced with this measurement. Safest option taken: no change to the user's output.
3. **cp3 recorded exception.** Animated WebP needs the sharp-from-buffer decode plus a scratch `localArgs` result; not started, exception reworded in SECURITY.md.
4. **cp4 audit.** The `privateJobDir`/`outputStaging`/`stagingTemp` callers are the ones listed in SECURITY.md (estimate, extract, jobs, library/outputs, proxies, privateRender); none lost its user, so nothing removed or flag-gated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/bgSealed.test.ts`: 2 pass, 0 fail (join, stack, slice pad from sealed files equal plain; only MMENC2 files in scratch; re-encoded composite join differs).
- bgSegments, bgLayers, panelBackground, renderDirectPath, laneSealedJoin, sealedWiring: 40 pass, 0 fail.
- `npm run typecheck`: clean.
- Full `npm test`: tests 6667, pass 6656, fail 0, skipped 11.
- `npm run build`: ok. `npm run docs:map:check` was stale before the regeneration; `npm run docs:map` run.

## Not verified
The wiring in `prepareSegments` was checked by typecheck and component-level parity tests, not by a full protected multi-scene export in the app (no in-app harness run this session). The follow-up should include one.

## Follow-ups
`planning/queue/3706id-SEC-scratch-intermediates-composites-webp.md` (composites via a muxer-level sealed join or one sealed output, animated WebP).
