# HEIC and HEIF photos

Montage Mirage imports, previews and converts Apple HEIC/HEIF stills. Extended develop tools stay in Image Studio later; basic viewing and Convert work today.

## Decoder

On **Windows**, Mirage prefers the **operating system HEIF decoder** (Windows Imaging Component / Microsoft HEIF Image Extensions). Many phone HEIC files also need Microsoft’s **HEVC Video Extensions** from the Store. When that path is missing or a file fails there, Mirage falls back to the **bundled libheif** decoder (`heic-decode`).

On **macOS and Linux**, Mirage uses the bundled libheif path and labels it that way.

Convert → **HEIC/HEIF → JPEG** shows a short **Decoder** badge (Windows HEIF or libheif) with an **i** tip explaining the active preference. This is a routing label, not a patent or licence clearance. HEVC-in-HEIC patent questions stay with counsel.

## Use it

1. Import HEIC/HEIF into the Library like other photos, or open **Convert**.
2. Choose **HEIC/HEIF → JPEG** to make upright JPEGs at the quality you pick.
3. Check the Decoder badge if you need to know which path this computer prefers.

## Limits

- Camera RAW is separate (not HEIC) and [not supported yet](raw-stills.md).
- Do not remove the libheif fallback without a working substitute on every supported OS.
- Notices still list heic-decode / libheif for the bundled path.

## Evidence

![Convert HEIC decoder label, Mirage](images/colour-heic-convert-mirage.png)
