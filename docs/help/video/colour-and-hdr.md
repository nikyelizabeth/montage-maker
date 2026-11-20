# Colour grade and HDR

How Montage Mirage keeps SDR and HDR integrity when you use [colour correction](colour-correction.md) or a [Library LUT](luts.md).

## Preview (always SDR today)

HDR sources are **tone-mapped to SDR** first. The colour grade, creative looks and optional user LUT then run in **display-referred Rec.709/sRGB**. The preview never shows a true HDR canvas until product policy allows it (`HDR_PREVIEW_ALLOWED`).

Order:

**source HDR → tonemap HDR→SDR → colour grade → creative looks → user LUT → SDR preview**

## Export

- **SDR export:** same order as preview (skip tonemap when the source is already SDR).
- **HDR export with a colour grade (or looks that need the 8-bit path):** Mirage uses the **SDR-limited** route — tone-map to SDR, apply grade / looks / LUT, then convert that picture into the HDR output signal (PQ or HLG). What you graded in preview is what goes out, then mapped to HDR.
- **HDR export without a grade or looks** (black or blurred bars): the clip can stay on the **HDR-native** path (source → output curve only). Adding a non-identity grade leaves that path.

Order with a grade:

**source HDR → tonemap HDR→SDR → colour grade → creative looks → user LUT → SDR→HDR output**

## Metadata

MaxCLL, MaxFALL and mastering-display metadata for PQ stay on the existing HDR encode path. The colour grade does not rewrite that SEI.

## Related

- [Colour correction](colour-correction.md)
- [LUTs](luts.md)
- [Export grade as LUT](lut-export.md)
