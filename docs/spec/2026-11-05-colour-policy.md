# Colour and alpha policy (SA3)

Status: **policy and types only. No behaviour or render output changes in 1.6.5.** Preview and FFmpeg export keep their current maths. This document fixes the conventions that later stages (SA2 render plan, the 1.6.18 colour work, the GPU prototype) must follow.

Sources: `docs/roadmap/ADDENDUM-ENGINE-ARCHITECTURE-2026-11-04.txt`, `docs/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt` (owner 2026-11-04 17:41), `docs/spec/architecture-readiness.md` (decision log: "Colour/alpha conventions, linear compositing, premultiplied alpha: APPROVED, SA3"). Types: `src/shared/colour/policy.ts`.

## 1. Facts today [repo]
- Preview is 8-bit sRGB (display) on canvas and WebGL. Compositing, blends and looks run in display-referred values.
- Export is FFmpeg. SDR is 8-bit 4:2:0 BT.709 by default. HDR10 (PQ) and HLG are BT.2020 at 10-bit, in `src/main/hdr.ts` and `src/main/encoderArgs.ts` (AV1 only as HLG; H.264 and VP9 are 8-bit).
- The visual operation registry (`src/shared/vor/registry.ts`) declares every operation with `colourSpace: display-rgb8` today. Nothing reads that field at render time yet.
- Stills are decoded by sharp (libvips). Colour profiles embedded in stills are not yet managed.

## 2. Working spaces
| Stage | Space | Rule |
|---|---|---|
| Storage in projects and caches | Source-native, as decoded | Never rewritten by a colour conversion. |
| Compositing, blends, opacity, transitions | **Linear light** (target), display-referred until the GPU/float path exists | Blending in gamma space is a known error. Any move to linear must be behind the ARCH-3 parity gate with a recorded tolerance. |
| Looks (contrast, sepia, vignette and others) | Declared per operation in the registry (`colourSpace`) | An operation may stay `display-rgb8` only if it is recorded as such and the parity fixture agrees. |
| Display output (preview) | **sRGB** (display) | Converted once, at the end. |
| Export SDR | **Rec.709** transfer and primaries, 8-bit (or 10-bit where the codec allows) | Matches today's FFmpeg output. |
| Export HDR | **PQ or HLG, BT.2020** primaries, 10-bit minimum | Today's HDR10/HLG path in `hdr.ts`. |

Alpha: **premultiplied alpha** inside the engine (compositing and blends operate on premultiplied RGBA). Straight alpha only at file boundaries (import of PNG/WebP, export of formats that require it). Round-trip straight → premultiplied → straight is tested in later stages (tolerance per the engine decision gate). Today's preview uses the canvas and CSS compositing; the premultiplied rule applies to the engine code that SA2 introduces.

## 3. Bit depth and precision
Working precision is a property of the render plan (SA2), not a global constant. Allowed values: 8, 10, 12, 16-bit integer, and float (16F/32F). Rules:
- No quantisation below the working depth. A stage declares its precision; the render plan inserts a conversion only where the depth changes.
- 8-bit is the only precision used by preview and by the current SDR export. Anything higher is opt-in until its parity test passes.
- Byte-size arithmetic for w × h × bytes-per-pixel uses checked 64-bit-range integers (see `limits-register` L-16).

## 4. Capability model: separate five stages
Every format or device is described per stage, not as one "supports HDR" flag:
`import` → `edit` → `preview` → `playback` → `export`.
Each stage has its own bit depths, chroma formats (4:2:0, 4:2:2, 4:4:4), transfer functions (SDR, PQ, HLG), primaries (709, P3, 2020) and rational frame rates (including high and variable rate). A stage may support less than the stage before it. Example: a file can import as 10-bit PQ, edit at 8-bit display, preview tone-mapped to SDR, and export back to PQ only when the export capability says so.

The capability register (`src/shared/vor/` and `hardware.ts`, per SA3/SA2) records three values for each capability: **vendor specification**, **detected on this machine**, and **tested by us**. Only the tested column makes a support claim.

## 5. SDR / HDR boundary
- **HDR stays on the FFmpeg path until 10-bit is proven** in the preview and in the GPU prototype. The preview remains SDR (8-bit sRGB) until Chromium HDR canvas output is checked on the test matrix (`architecture-readiness.md`, open research question).
- Export HDR (PQ/HLG) stays as it is now: FFmpeg, BT.2020, 10-bit. Metadata (MaxCLL/MaxFALL, mastering display) is preserved on the existing path only.
- HDR-to-SDR conversion for preview (tone mapping) is a separate operation and must be declared in the registry before use; it is not a silent default.
- Any new HDR delivery codec needs its licence review first (1.9.x commercial list).

## 6. ICC handling for stills (plan, not implemented)
1. Read the embedded ICC profile (if any) when a still is imported. Record it in the asset metadata.
2. Convert to the working space once, on import or at the first processing step, using the profile's transform (libvips/lcms via sharp). Do not convert on every preview frame.
3. Untagged stills are assumed sRGB, as today. This keeps current output unchanged.
4. Export writes an ICC profile for stills when the output format supports it. Metadata is kept, not dropped, unless the user chooses otherwise.
5. Wide-gamut (P3, 2020) stills are shown tone- and gamut-mapped to sRGB in preview; the original stays unchanged in the project.
Tests for step 2 belong to the stage that implements it (not SA3).

## 7. Parity and tolerances
- Preview and export must agree within the ARCH-3 gate (mean absolute difference < 3/255 plus a recorded known difference) for each registered operation. Changing an operation's `colourSpace` or precision requires a new fixture result.
- Quantitative criteria for future colour work (from the out-of-core update): mean ΔE2000 ≤ 1 and max ≤ 3 on reference charts; HDR code values within tolerance with metadata preserved; alpha round-trip tests.

## 8. What SA3 does not change
- No preview or export code reads these types yet.
- Existing rendering, FFmpeg filters and HDR output are unchanged.
- Limits (encoder sizes, bit depths in the encoder tables) are recorded in `2026-11-05-limits-register.md`, not changed here.

## Related
[GradeSpec (1.6.19)](2026-11-20-grade-spec.md) · [Resource tiers](2026-11-05-resource-tiers.md) · [Limits register](2026-11-05-limits-register.md) · [Visual operation registry](2026-11-05-visual-operation-registry.md) · [Render plan](2026-11-05-render-plan.md) · [HDR plan](2026-11-01-hdr-plan.md)
