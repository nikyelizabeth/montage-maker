# Thumbnail maker

Make a **video or social thumbnail** from a still already open on the Image page. You pick a dated platform size, a layout template and a bold text style, preview it at real pixel size (scaled to fit the dialog), then export a **new** file. The original is never changed.

Available when the Image page is on (development flag).

## Platform sizes

Sizes come from an in-repo table (dated in the app). Labels describe common uses only — there are **no** platform logos or trademarked artwork, and nothing is downloaded or posted.

| Size (example) | Typical use |
| --- | --- |
| 1280 × 720 | Landscape video watch-page thumbnail |
| 1080 × 1920 | Vertical short / story cover |
| 1080 × 1080 | Square feed still |
| 1080 × 1350 | Portrait feed still |
| 1200 × 630 | Link-share card |
| 1600 × 900 | Wide landscape still |

## Templates and text

- **Subject left / right / center** and **Text heavy** place the picture and a dark band for type.
- **Bold fill**, **Outline** and **Shadow + outline** keep titles readable on busy pictures.
- Fonts are bundled licence-clean (**Inter** and **Space Grotesk**, SIL OFL).
- **A / B** variants change type scale (and outline style for B) so you can compare two looks.

Subject framing uses your current quick-edit crop and **Local** masks when you export. There is no cloud cut-out.

## Use it

1. Open the **Image** page and open a picture.
2. Press **Thumbnail…** (or Ctrl K → **Thumbnail maker…**).
3. Choose size, template, text style and variant; type a title (and optional subtitle).
4. Check the real-size preview (dark or light chrome; watch-page or mobile frame when relevant).
5. **Export A…** / **Export B…** or **Export A + B…** — each save asks for a **new** file name.

Protected-library pictures are not exported to a plain file here (same rule as Image Studio export).

## Screenshots

![Thumbnail maker — Mirage](images/image-thumbnails-mirage.png)

## Related

- [Image Studio](image-studio.md) — open, quick-edit, export
- [Local adjustments and masks](masks.md) — subject masks for framing
- [Photo merges](merges.md) — combine several stills into one new file
