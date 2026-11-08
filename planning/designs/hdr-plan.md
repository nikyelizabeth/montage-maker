# HDR: input tone mapping (A) and opt-in HDR export (B): plan

Status: plan, senior-reviewed (see §9; §7 overrides earlier sections where they differ). No code yet. Target release: the next one after 1.3.0 (1.3.0 is already out).

## 0. What the bundled tools can do (measured, T25 spike, 2026-11-02)
Spike: a throwaway `node:test` that ran the bundled binaries on synthetic clips (SDR grey/white/red patches converted to BT.2020 PQ and HLG 10-bit with `zscale` and encoded with `libx265`).

| Item | Result |
|---|---|
| ffmpeg (`ffmpeg-static`) | **6.1.1** gyan.dev essentials |
| ffprobe (`ffprobe-static`) | **4.0.2** (2018). `-show_streams` gives `pix_fmt`, `color_range`, `color_space`, `color_transfer`, `color_primaries`, `profile`; `-show_frames -read_intervals %+#1` gives the HDR10 side data (mastering display, MaxCLL/MaxFALL). It does **not** know `stream_side_data`/`frame_side_data` sections or Dolby Vision records. |
| Filters | `zscale` ✔ `tonemap` ✔ `colorspace` ✔ `lut3d` ✔ `scale_cuda` ✔; `libplacebo` ✘ `tonemap_opencl` ✘ `tonemap_cuda` ✘ |
| `tonemap` operators | `hable`, `mobius`, `reinhard`, `clip`, `linear`, `gamma` run; `bt2390` does **not** exist in this build |
| Encoders | `libx265` ✔ `hevc_nvenc` ✔ (Main10 + p010 **ran** on this machine's NVIDIA GPU) `av1_nvenc` ✔ `libaom-av1` ✔ (10-bit, slow) `prores_ks` ✔ `libvpx-vp9` ✔ (profile 2 10-bit ran) `hevc_qsv` ✔ `hevc_amf` ✔ `libsvtav1` ✘ |
| `libx264` High 10 | ✔ (`-pix_fmt yuv420p10le`); colour tags kept, and kept through `concat` demuxer `-c copy` |
| Colour tags | `-color_primaries/-color_trc/-colorspace` reach the stream for libx264, libx265, hevc_nvenc, libaom-av1, prores_ks (mov) |
| HDR10 static metadata | libx265 writes it only via `-x265-params master-display=…:max-cll=…`; without it, no side data. hevc_nvenc in 6.1 has no way to write it (to be verified for MP4/MOV `mdcv`/`clli` boxes; see risks) |
| 10-bit graph ops | `blend`, `split`, `overlay=format=yuv420p10`, `format=gbrp10le/yuv444p10le` chain ran end to end |
| Speed (1080p, 50 frames, one process) | plain decode+scale 0.13 s; **with zscale→tonemap→zscale 1.24-1.29 s** (≈10× the filter cost, ~40 fps) |

Patch measurements (8-bit Y/Cb/Cr of the decoded frame; SDR original: grey **117**/128/128, white **235**/128/128, red **65/100/212**):

| Chain on the PQ clip (HLG within ±1) | grey | white | red |
|---|---|---|---|
| Today (no conversion: `format=yuv420p`) | 103 | **143** | 90/111/150 (washed out, dim, desaturated) |
| `colorspace` filter only (primaries/matrix, no transfer) | 103 | 143 | 86/110/165 |
| zscale linear `npl=203` → `tonemap=mobius` → BT.709 | **117** | 201 | 62/105/206 |
| zscale linear `npl=203` → `tonemap=reinhard` | 115 | 187 | 58/107/200 |
| zscale linear `npl=203` → `tonemap=hable` | 84 | 151 | 48/112/182 (too dark) |
| zscale linear `npl=100` → `tonemap=mobius` | 151 | 218 | 69/101/218 (mid-tones too bright) |
| zscale linear `npl=203` → `tonemap=clip` | 117 | 235 | 65/103/212 (exact round trip, hard-clips highlights) |

Conclusions: the problem in the request is real (white comes out at 143 instead of 235, red loses saturation). `zscale` + `tonemap` work; **linearise with `npl=203` (BT.2408 reference white) and use `mobius`** (`desat=0`): mid-tones and colours land on the SDR values, highlights above reference white roll off softly. No `colorspace`-only fallback is acceptable as "correct" (it fixes gamut but not brightness).

## 1. Detection (A)
New `src/main/hdr.ts` (pure, unit-tested):
```ts
export type Transfer = 'pq' | 'hlg'
export interface ColorInfo { transfer: Transfer | 'sdr'; wide: boolean /* BT.2020 primaries */; bits: number; range: 'tv' | 'pc'; mastering?: { maxLum: number; minLum: number }; maxCll?: number; dolbyVision?: boolean }
export function colorOf(stream: ffprobeStream, firstFrame?: ffprobeFrame): ColorInfo
export function isHdr(c: ColorInfo | undefined): boolean // transfer !== 'sdr'
```
Rules (from the video stream; the first frame only when the stream says PQ, for HDR10 side data):
- `color_transfer === 'smpte2084'` → `pq`; `'arib-std-b67'` → `hlg`. Anything else (including untagged) → `sdr`: **untagged files are never treated as HDR** (no change for them).
- `wide`: `color_primaries === 'bt2020'`. SDR + wide (BT.2020 SDR, rare) gets a gamut-only conversion (zscale primaries, no tone map).
- Dolby Vision: profile 8.1 (PQ base) and 8.4 (HLG base, iPhone) carry their base layer's transfer in the HEVC VUI, so they are detected as `pq`/`hlg` and the base layer is used (correct for SDR mapping; the DV enhancement RPU is ignored). ffprobe 4.0.2 can't read the DV record, so `dolbyVision` is only set from `codec_tag_string` `dvh1`/`dvhe`. **Profile 5** (no compatible base: tag `dvh1/dvhe` with unspecified transfer) can't be shown correctly without `libplacebo`: mark it, treat as SDR, and show "Dolby Vision profile 5: colours can't be converted" on the item (no silent wrong colours).
- Photos (HDR gain-map JPEG/HEIC) are out of scope: they keep today's SDR base image.

Where it is stored:
- `probeMedia` (`src/main/ffmpeg.ts`) adds `color: ColorInfo | null` to `ProbeInfo` (one extra `-show_frames -read_intervals %+#1` call **only** when the stream is PQ).
- `MetaEntry` (`metaCache.ts`) gets `color?: ColorInfo`, plus `colorV?: number` so entries written before this change (no `colorV`) are re-probed once for videos/GIFs. Same for the encrypted Library item index (protected items are never in the meta cache).
- `checkInputs` (`render.ts`) returns `colors: Map<path, ColorInfo>` next to `signatures`; `planScene`/segment planning reads it (authoritative at export time, never the project file).
- `MediaItem` gets an optional derived `hdr?: Transfer` filled by scan, only for UI (badge "HDR", the preview note). Optional field: no project migration, older builds ignore it.
- Split/Trim's `probeSplitSource` and Convert's source probe read the same `colorOf`.

## 2. Tone mapping to SDR BT.709 (A)
One function, used everywhere a video frame becomes SDR:
```ts
/** Empty for SDR sources: SDR graphs are unchanged. */
export function toSdr(c: ColorInfo | undefined): string
// pq/hlg: zscale=tin=<smpte2084|arib-std-b67>:pin=2020:min=2020_ncl:rin=<tv|pc>:t=linear:npl=203,format=gbrpf32le,
//         zscale=p=709,tonemap=tonemap=mobius:desat=0,zscale=t=709:m=709:r=tv,format=yuv420p
// sdr+wide: zscale=pin=2020:min=2020_ncl:tin=709:p=709:m=709:t=709:r=tv,format=yuv420p
export const TONEMAP_VERSION = 1
```
- Input properties are passed **explicitly** from the probe (`tin/pin/min/rin`), not taken from frame tags, so an oddly tagged decode can't change the result.
- Placed right after decoding, before crop/scale/looks, so every later step (framing, looks, blur bars, transitions) sees the same SDR frames it sees today. Cost reduction (task A2): when the source is larger than twice the target size, a 10-bit `scale` to ≤2× target is put before `toSdr` (part of the chain, hence of the key).
- Fallback if `zscale`/`tonemap` is missing (a different ffmpeg build): `setupCheck`/hardware probe records `hdrFilters: boolean` from `ffmpeg -filters`; without them HDR sources are used **unconverted as today**, and the item and export dialog say "HDR clips can't be converted on this computer; colours will look washed out". No `colorspace`-only half fix.
- Applies to:
  1. Export clip segments: `encodeSegment` (`render.ts`) — the `[0:v]` prefix `pre` gets `toSdr(...)` first; `encodeJoin` uses already-made segments (no change).
  2. Background segments: `bgSegments.ts` `sourceJob`/`bgPieceJob` (`[0:v]format=yuv420p…`).
  3. Overlay video layers: `overlays.ts` `layerInput` (`format=rgba` steps) gets `toSdr` before `format=rgba`.
  4. Proxies: `proxies.ts` `make` (`proxyScale(...)` → scale first, then `toSdr`, then `format=yuv420p`; the alpha/VP9 proxy path likewise).
  5. Thumbnails: `thumbs.ts` `make` and `makeProtected` (`-vf scale=…` → `scale=…,<toSdr>`; scale first is fine for a 1-frame thumbnail).
  6. Split/Trim re-encodes to a codec/pixel format that can't carry HDR (see §2.1).
  7. Convert video/GIF outputs (`convert.ts` `convertAv`): `toSdr` in the `-vf`; **HDR sources skip the CUDA decode path** (`gpuDecodable` returns false: there is no `tonemap_cuda`).
  8. Library hover preview/“Play” of originals: Chromium plays the original file and tone-maps by itself (differently). A1 records it; A3 decides whether hover uses the proxy for HDR items (recommended).

### 2.1 Split/Trim and Convert policy
- Split/Trim **fast (stream copy)**: unchanged; HDR stays HDR (lossless cut).
- Split/Trim **precise (re-encode)** uses `matchVideo` (same codec as the source). HDR source + HEVC/ProRes/VP9 output: keep HDR (10-bit pixel format, explicit `-color_*` tags, and for libx265 PQ the `master-display`/`max-cll` from the probe). Only when the matched encoder is 8-bit-only (h264_nvenc, VP8, MJPEG, `yuv420p` x264 of an HDR source) the piece is tone-mapped with `toSdr`. Rationale: Split/Trim promises "same as the original". **Planner decision needed** if the request meant "always SDR" here.
- Convert: outputs are SDR formats (MP4 H.264, GIF, images) → always `toSdr`. A future "keep HDR" Convert option is out of scope.

## 3. Cache keys (A)
Rule: a key changes **only** when the source is HDR (or SDR-wide). SDR sources keep byte-identical keys and graphs.
- Export segments: `segmentKey` (`render.ts`) pushes `tm:${TONEMAP_VERSION},${transfer}${wide?',w':''}` into `extra` only for such sources. Join keys derive from segment keys (automatic). Background pieces: `bgSegments.ts` `hash([...])` gets the same suffix per HDR item.
- Proxies: `target()` key appends `|tm1` only for HDR sources (both plain and protected keys).
- Thumbnails: key appends `|tm1` only for HDR sources (plain and protected). The thumbnail code needs the colour info: from `getMeta` (present after scan); if absent, probe once (cheap) before deciding.
- Overlay pre-merge (`overlayMerge.ts`): only presets (SDR); unchanged.
- Split/Trim and Convert make no caches.
- Already-made (washed-out) caches of HDR sources are simply not hit any more and age out through the existing prune.

## 4. HDR export pipeline (B)
### 4.1 Setting
`RenderSettings.hdr?: { transfer: 'hlg' | 'pq'; refWhite: number /* nits, default 203, 100-300 */ } | null`. Unset/null = SDR exactly as today. Shown in Advanced export settings as "HDR (HDR10 / HLG)", off by default, with a transfer choice (HLG default: needs no static metadata, looks right on SDR screens too; PQ = HDR10) and "Reference white (graphics, SDR clips): 203 nits". Saved in export presets like other render fields; equal-part and range exports read the same settings.

### 4.2 Where 8-bit / SDR is assumed today (all must follow `pix`/`hdr` when on)
| Place | Today |
|---|---|
| `encoders.ts` `videoEncodeArgs`, `formatEncodeArgs` | `-pix_fmt yuv420p` (x264, nvenc, amf, x265, hevc_nvenc, av1_nvenc, vp9); QSV `format=nv12,hwupload` |
| `encoders.ts` `segmentEncodeArgs`/`rawSegmentArgs`, `SEGMENT_CRF` | H.264 8-bit intermediates (x264 / h264_nvenc) |
| `render.ts` `encodeSegment` | `format=yuv420p` after the picture, filler `color=` + `format=yuv420p` |
| `render.ts` `sceneGraphRaw` | `base0` `color=…,format=yuv420p`, `[o]format=yuv420p`, xstack/pad `color=black` |
| `graphs.ts` `framedGraph`, `sliceGraph`, `onSliceGraph`, `joinGraph` | `format=yuv420p` everywhere, pad/`color=` colours |
| `txgraph.ts` shaped transitions | `format=yuv444p`, `mergeplanes …:yuv444p`, mask piped as 8-bit `gray` |
| `bgSegments.ts` | `format=yuv420p` (3 places) |
| `overlays.ts` | layers composited as `rgba`/`gbrp`/`gbrap` 8-bit, `[olv]format=yuv420p` |
| `textRender.ts` | text drawn to 8-bit sRGB PNGs |
| Looks (`ffLook`/`ffDynamic`, `src/shared/...`) | some FFmpeg filters are 8-bit only (to audit: `eq`, `vignette`, `colorbalance`, `curves`, `hue`, `noise`, …) |
| `estimate.ts` sample sink | lossless `libx264 -qp 0` 8-bit reference |

### 4.3 Design
- **Signal domain**: the whole graph works in the **output's HDR signal** (BT.2020, PQ or HLG), 10-bit (`yuv420p10le` between filters, `yuv444p10le` where 444 is used today, `gray10le` masks). Blending, dissolves, overlays and pads happen in signal space, as SDR does today in gamma space (standard practice; documented).
- One helper in `hdr.ts`: `toOutput(c: ColorInfo | 'graphics', hdr: HdrSettings): string`
  - SDR source / graphics / colours → zscale linear from BT.709 with `npl=refWhite` → BT.2020 → PQ or HLG (`npl` chosen so SDR white = refWhite; for HLG the BT.2408 mapping puts 203 nits at 75 % signal; a unit test asserts the code values: PQ ≈ 58 %, HLG ≈ 75 % for 203 nits).
  - Same-transfer HDR source → nothing but `format=yuv420p10le` (exact pass-through).
  - HLG source → PQ output, or PQ → HLG: zscale linear → other transfer; PQ content brighter than 1000 nits going to HLG is tone-mapped (`tonemap=mobius`, `peak` from MaxCLL/mastering, else 1000 nits).
- **Colours** (`ffColor` backgrounds, letterbox, gutters, fillers, dip-to-colour): `color=` sources are made in SDR (`format=gbrp`) and passed through `toOutput('graphics')` once per graph (a fixed colour is cheap); never `color=…,format=yuv420p10le` directly (would use the wrong matrix and brightness).
- **Overlays, text, presets**: RGBA 8-bit inputs → `toOutput('graphics')` keeping alpha (zscale with `gbrap`/`gbrapf32le`; **to verify in B1**, fallback: split alpha → convert colour → `alphamerge`), then overlay in `yuva444p10`/`gbrap10`. Text/overlay brightness = refWhite (white text = reference white, never peak).
- **Looks**: B2 audits every `ffLook`/`ffDynamic` filter for 10-bit formats. 10-bit capable → run as is. 8-bit only → either a 16-bit replacement (e.g. `curves`/`colorchannelmixer`/`lutrgb` work at 16-bit) or, for that clip only, apply the look in SDR before `toOutput` (the clip is then SDR-limited; the export dialog lists "These effects limit HDR: …"). No silent 8-bit auto-conversion: a test asserts no auto-inserted 8-bit format in HDR graphs (parse `-v debug` "auto_scale" or check graph strings).
- **Segments (intermediates)**: CPU `libx264 -pix_fmt yuv420p10le` (High 10, tags kept, proved in spike) at the same CRF; GPU `hevc_nvenc -profile:v main10 -pix_fmt p010le` (h264_nvenc has no 10-bit). QSV/AMF segment encoders fall back to CPU for HDR (no 10-bit upload path written yet). `segmentCacheTag` / `segmentKey` gets `hdr:${transfer},${refWhite}` only when HDR export is on (SDR keys unchanged).
- **Final encode** (`formatEncodeArgs` with an `hdr` option): `-pix_fmt yuv420p10le|p010le`, `-color_primaries bt2020 -color_trc smpte2084|arib-std-b67 -colorspace bt2020nc -color_range tv`, and:
  - libx265: `-x265-params …:colorprim=bt2020:transfer=…:colormatrix=bt2020nc` + for PQ `hdr10=1:hdr10-opt=1:repeat-headers=1:master-display=…:max-cll=…` (master display = BT.2020/D65, 1000 nits default or the brightest source's mastering; MaxCLL/MaxFALL = max over HDR sources, or 1000/400 for an all-SDR timeline).
  - hevc_nvenc / av1_nvenc: Main10/10-bit, tags; **HLG only** unless B1 proves the MP4/MOV muxer writes `mdcv`/`clli` from side data (else PQ uses libx265; the dialog says so).
  - prores_ks: already 10-bit 4:2:2; add tags (spike: tags reach the MOV).
- **Encoder/container matrix** (HDR on):

| Format | HDR | Encoders |
|---|---|---|
| MP4/MKV HEVC | ✔ HLG, PQ | libx265 (CPU), hevc_nvenc (GPU; PQ only if metadata verified) |
| MP4 AV1 | ✔ HLG; PQ if metadata verified | av1_nvenc (libaom-av1 is not offered: too slow, as today) |
| MOV ProRes 422 | ✔ HLG, PQ | prores_ks |
| MP4/MKV H.264 | ✘ refused: "H.264 can't carry HDR here. Choose HEVC, AV1 or ProRes." | — |
| WebM VP9 | ✘ refused for now (profile 2 works, but CPU-only and slow; later) | — |

  QSV/AMF HEVC 10-bit: not offered for HDR in the first version (fall back to CPU, as for blocked encoders).
- **Compose** (`composeArgs`, `sceneJoinArgs`, composites `compositeExt`/`timescaleArgs`, overlays-merged, equal-part `sink`): same graphs with the HDR formats; composite joins stay stream copies (tags survive `concat -c copy`, spike). Equal parts via the segment muxer: test each part's tags.
- **Audio**: unaffected.

### 4.4 Preview and HDR sample
- The canvas preview stays SDR (tone-mapped proxies from A). When HDR export is on, the preview shows a small note: "Preview shows SDR. HDR is in the exported file." with **"Export an HDR sample (5 s)"**: a normal range export (existing `cut`) of 5 s from the playhead with the project's settings, into the temp/exports folder, opened with the system player. No new pipeline.

### 4.5 Estimator
- Workload gains `hdrFrames` (frames of HDR sources needing `toSdr` or transfer conversion) and `hdrOut: boolean`. Until learned, HDR source frames cost ×(measured ratio, initially 8) in the segment phase; HDR out uses the 10-bit encoder's own learned rates (perf records gain `hdr: true` so 8-bit records don't skew them). `sampleRef` includes `hdr` so sample timings are per mode.
- Space: 10-bit intermediates ≈ +25 % segment bytes until learned.

## 5. Tests
Synthetic clips are generated in tests with the bundled ffmpeg exactly as in the spike (SDR patches → `zscale` → libx265 10-bit, PQ with HDR10 metadata and HLG), 3×64 px, under a temp dir (fast, < 2 s).
- `test/hdr.test.ts` (A1): `colorOf` table (PQ, HLG, BT.2020 SDR, untagged, DV tags, profile 5); `toSdr` strings; real-ffmpeg round trip: PQ/HLG clip through `toSdr` gives grey 117±3, red within ±6 of SDR, white ≥195; today's chain fails that (guards the bug).
- Key stability (A1/A2): golden keys/args for SDR sources before vs after (segmentKey, proxy key, thumb key, encoder args); HDR sources change.
- Integration (A2/A3): `encodeSegment`, proxy, thumbnail, Split re-encode and Convert on the synthetic clips → decoded patch values as above; Split copy keeps tags; HEVC re-encode keeps HDR tags/metadata.
- B: `toOutput` code values (PQ 58 %, HLG 75 % at 203 nits; refWhite 100/300 move them); SDR-off args byte-identical (golden arg arrays for a fixture project: segments, compose, joins, shaped joins, overlays, final encode); HDR on: every graph contains no `yuv420p[,;\]]` 8-bit format and no `gray` mask; final file probes Main10 + tags (+ side data for x265 PQ); equal parts and range export carry tags; refused formats return the message.
- In-app (planning/app scripts): HDR badge on a synthetic HLG item; thumbnail/preview patch colours (screenshot + pixel read); Advanced settings toggle (off by default, refused formats message); "Export an HDR sample (5 s)" produces a file that probes HLG.

## 6. Risks
1. **ffprobe 4.0.2** can't see DV records and is old; detection relies on VUI tags (fine for phones). Option later: probe with ffmpeg 6.1 (`-f null` + `showinfo`) or update ffprobe-static.
2. **NVENC HDR10 metadata** not written in ffmpeg 6.1 → PQ on GPU may lack MaxCLL/mastering. Mitigation: HLG default; PQ on libx265 unless verified.
3. **Tone-map speed**: ~10× filter cost for HDR sources (CPU only; no GPU tone map in this build). Pre-downscale before `toSdr`; estimator weight.
4. **Looks at 8-bit**: some effects can't be 10-bit; handled per clip with a message.
5. **Overlay alpha through zscale**: unverified; fallback split/alphamerge.
6. **Chromium hover preview** of original HDR files tone-maps differently from ours.
7. Profile-5 DV and HDR photos unsupported (stated in UI).
8. Re-probe of every video once after update (meta `colorV`): a one-time background cost on large Libraries; done lazily (scan/prep queue, not at startup).

## 7. Changes from the senior review (binding for implementation)
1. **Cache cleanup covers both key variants.** `forgetThumbnail` (`thumbs.ts`) and `forgetProxies` (`proxies.ts`) delete the plain key **and** the `|tm1` key (one shared key helper per cache), so plaintext caches of an HDR file moved into a protected area aren't left behind.
2. **Stream-copied lanes.** Lane segments are joined by `concatCopy` (`render.ts`), whose MP4 header keeps the first segment's parameters. `toSdr` ends with `setparams=color_primaries=unknown:color_trc=unknown:colorspace=unknown` so tone-mapped segments are encoded exactly like today's untagged SDR segments; a test concatenates a mixed lane (SDR + tone-mapped) and probes it. In B every segment of a lane uses the same encoder, bit depth and tags.
3. **SDR goldens first.** A1 captures golden outputs (segment/join/shaped-join/background/overlay graphs, compose args, proxy and thumbnail keys and args, encoder args) for a fixture project **before** any builder changes; every later task must keep them identical.
4. **Colours reach every planning path.** `colors` becomes a required field of the planning context (`planScene` callers: export, `estimate.ts` `describeBatch`/`sampleBatch`, `benchmark.ts`), so typecheck forces each caller; the estimator reads a new `metaColors()` lookup (like `metaCodecs()`).
5. **Protected items: one decrypted copy.** `probeMedia` takes one local file (`localArgs`) and runs both the stream and the first-frame read on it (no second decrypted copy). `checkInputs`' early return re-probes cached video/GIF entries without `colorV`. Library preparation's meta step (`library/prepare.ts`) fills the item's colour in its encrypted index. `MediaItem.hdr` in a plain project is a minor metadata exposure: accepted, recorded in HANDOFF.
6. **No probing on the thumbnail/proxy hot path.** `target()`/thumbnail `make()` use the colour only if already known; otherwise the existing key. When the lazy re-probe finds an HDR item, its thumbnail/proxy entries are invalidated, including the renderer's URL cache (today only `forgetProtectedThumbs` does that). Proxy `make()` already probes and writes under the right key.
7. **Parity coverage.** `bgSegments.ts` opens a video twice in one job: both inputs get `toSdr`. Hover preview (`hoverPreview.ts`) and Split's player (`SplitView.tsx`) use the proxy for HDR items. **Proxies land in the same commit as segments (A2).**
8. **B: SDR sources stay SDR until the segment end.** For SDR sources, crop/scale/looks run exactly as today (8-bit SDR) and `toOutput` is applied once at the end of the segment; only HDR sources run the looks in 10-bit (shrinks the 8-bit audit to HDR sources and keeps parity with the preview).
9. **Parameter colours.** `pad=color`, `xstack fill`, fade/dip colours are parameters, not streams: `toOutput` can't reach them. B0 decides between computed HDR code values (`hdrColor(hex, hdr)`, unit-tested against zscale output) and colour sources overlaid.
10. **B0 spike first; setting/UI last.** The HDR setting stays hidden (dev flag) until B4.
11. Switching HLG↔PQ or the reference white changes every segment key (full re-render): expected; the dialog says so.
12. Deferred: the estimator mispredicts cache hits for protected HDR items (no colour without unlocking); minor.

## 8. Task breakdown
A (input, SDR output):
- **A1** SDR goldens (§7.3). `hdr.ts` (`colorOf`, `toSdr` incl. `setparams`, `TONEMAP_VERSION`, key helpers), `probeMedia` colour (one local file), meta cache `colorV` re-probe + `metaColors()`, Library index colour via prepare, planning-context `colors` (required), `MediaItem.hdr` badge, filter capability check. Tests: `hdr.test.ts` (table + real-ffmpeg patch test that fails on today's chain). Commit.
- **A2** Export segments (incl. both inputs in `bgSegments`), background pieces, overlay video layers, **proxies** (keys, both-variant forget), hover/Split player use proxies for HDR; pre-downscale; estimator `hdrFrames` weight. Tests incl. mixed-lane concat probe; in-app preview patch check. Commit.
- **A3** Thumbnails (keys, both-variant forget, renderer cache invalidation), Split/Trim policy (§2.1), Convert (`toSdr`, no CUDA path for HDR). Tests + in-app checks. Commit.
B (HDR export, opt-in):
- **B0** Spike tests (kept as tests where useful): NVENC HEVC/AV1 `mdcv`/`clli` in MP4/MOV, zscale alpha, parameter colours (`hdrColor` vs zscale), 10-bit support of `blend`/`maskedmerge`/`mergeplanes`/`xfade`-style graphs and masks, High10/Main10 decode cost; `toOutput` code values (PQ 58 %, HLG 75 %). Results update this plan. Commit (tests + plan).
- **B1** `RenderSettings.hdr` (hidden), format/encoder matrix and refusal messages, `formatEncodeArgs`/segment encoders HDR args and keys; SDR goldens unchanged. Commit.
- **B2** 10-bit graphs: segments (SDR sources: today's chain + `toOutput` at the end; HDR sources 10-bit), `graphs.ts`, `sceneGraphRaw`, colours per B0; looks audit for HDR sources + per-clip message. Commit.
- **B3** Transitions (`txgraph.ts`, joins, scene joins), overlays/text/presets via `toOutput('graphics')`, backgrounds. Commit.
- **B4** UI (Advanced export: off by default, transfer, reference white, re-render note), presets, compose/equal parts/range/composites tags, preview note + "Export an HDR sample (5 s)", estimator `hdrOut`, help topic. Final verification with **`qa-engineer`**. Commit.

## 9. Senior-engineer review (T25, 2026-11-02)
Verdict: proceed with changes; A sound, B needs a spike before UI/graph work. Blockers 1-4 (cache cleanup of both keys, stream-copy lane headers, goldens too late, colours missing from estimate/benchmark planning) are folded in as §7.1-7.4. Recommendations accepted: §7.5-7.11 (protected single-copy probe, no hot-path probing, parity coverage and proxies in A2, SDR-stays-SDR for B, parameter colours, B0 spike, UI last). Deferred: §7.12 (estimator cache-hit mispredictions for protected HDR items).
