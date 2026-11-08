Task: AX-transparent-images-export · Result: done

Changes:
- `src/main/graphs.ts`: `seeThroughClip`, `keepsAlpha`; `framedGraph` takes `keepAlpha` (yuva420p chain on a background slice).
- `src/main/segmentGraph.ts`: `flattenOn` (RGBA picture laid on the cell colour right after the crop; `lutrgb` copy + `overlay`; drawbox rejected, it shifted the colour); `frameGraph`/`segmentPicture` use it; segment key adds `alpha:2,<cell colour>` for see-through clips only (opaque keys unchanged).
- `src/main/render.ts`: `withSeeThrough` (run-time only; `item.alpha` from `imageMeta().hasAlpha` for png/webp/tif/avif, all `.gif`), applied in `renderBatch`.
- `src/main/images.ts`: `pipeStill` pipes PNG (not JPEG) for any non-HEIC picture with alpha.
- `test/seeThrough.test.ts` (new, 5 tests); `planning/app/checks/ax-run.mjs` (in-app check); HANDOFF, CHECKLIST, release-notes line in `planning/queue/0430-99b-prep-1.6.1.md` (gitignored, not in the commit).

Decision (documented in HANDOFF AX): the Preview fills the whole cell opaquely and draws the picture over it, so a transparent area shows the cell's own backdrop (per-panel background if set, else the project colour, or its background slice), never a lower overlapping panel. The export now equals that.

Commits: 851e98f Export: transparent images keep their transparency

Checks:
- `npm run typecheck`: clean.
- `test/seeThrough.test.ts`: 5/5 (real FFmpeg: 50% red PNG over blue gives about 128,0,127 in Fit and Fill, and over a green background slice gives about 128,127,0; the old chain gave pure red).
- `npm test` twice: 1371 tests, 1370 pass, 0 fail, 1 skipped, both runs. `npm run build`: ok.

Agent findings: none consulted.

Deviations / open questions:
- Task text said transparency may show "panels underneath"; the Preview doesn't do that (opaque cell), so the export matches the Preview instead.
- Limits (in HANDOFF): HDR export with a see-through picture on a background slice flattens onto the cell colour; blurred bars come from the already-flattened picture; the estimator doesn't know `alpha` (a cached alpha segment may be counted as new); alpha video as panel media is unsupported anywhere; overlays and title-card images already handled alpha and were not changed.
- Not run in-app: transparent GIF, animated alpha WebP. "auto" encoder was set, but I did not confirm a GPU encoder was actually used on this PC.

In-app checks (`node planning/app/checks/ax-run.mjs`, fresh instance, results in `planning/app/shots/ax-results.json`), Preview vs export mean abs diff (< 3 required), all PASS:
- CPU x264: PNG over project colour 1.22; WebP over per-panel colour 1.04; PNG over an overlapped panel 1.25.
- "auto" encoder: 1.24; 1.05; 1.26.
- Screenshots looked at by eye: `planning/app/shots/h1-ax-auto-webp-52-export.png`, `h1-ax-cpu-png-27-export.png` (also `h1-ax-*-preview.png`, `ax-final.png`).

Manual checks needed: a real transparent GIF and animated alpha WebP; an export on the actual GPU encoder.
