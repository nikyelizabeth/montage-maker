# Image Studio (in development)

Image Studio is off unless it is enabled for this build. When it is on, an **Image** page appears in the page list on the left of the studio bar and in Ctrl K.

![The Image page before a picture is open](images/image-studio-empty.png)

## What is built
- **Edit in Image Studio** opens a picture here. The original file is not changed or linked. Two ways in:
  - **Library:** select one picture, then choose **More › Edit in Image Studio** in the selection bar.
  - **Player:** open a picture in the Player, then **⋯ Actions › Edit in Image Studio**.

  ![The Player Actions menu with Edit in Image Studio](images/image-studio-player-actions.png)
- **Open picture** opens a JPEG, PNG, WebP, BMP, TIFF, HEIC or AVIF picture. It uses the same picture reader as the Library, so what you see is what the Library shows.
- **Export as new file** writes a PNG, JPEG or WebP to a name you choose. The original is never changed and is never overwritten. If the name already exists you are asked to pick another.

  ![A picture open on the Image page](images/image-studio-opened.png)
- **Camera and location data:** by default the new file **keeps** the picture’s camera, GPS and other EXIF/IPTC/XMP tags. Tick **Remove camera and location data** only when you want those removed from the export (opt-in). The original is never changed. Editing individual tags is not in this build. Video export metadata privacy stays later.
- **Quick edit:** Crop (turn + shape), Adjust (shared colour grade) and Filter beside the picture. The preview sits centred in the stage; on the Crop tab a guide shows the crop on the original while you adjust. The caption reports the **edited** pixel size (and the source size when they differ). **Show original** / **Reset edits**. Export applies the stack to a **new** file.
- **Effects:** the Filter tab also has an ordered list of blur, sharpen, noise, distort and render effects (see [Image effects](filters.md)).
- **Local adjustments:** the Local tab limits an adjustment to a shape, a brush-painted area or a gradient (see [Local adjustments and masks](masks.md)).
- **Retouch:** the Retouch tab paints clone, heal, spot heal, dodge, burn, blur, sharpen and smudge strokes (see [Retouch](retouch.md)).
- **Copy settings** / **Sync edits…:** copy the stack from one picture and apply a per-setting checklist to many others through **Jobs** (see [Sync edits](sync-edits.md)). Both stay disabled until there are edits to copy.
- A picture kept in a protected area is not exported to a plain file here (no plaintext copy, EXIF dump or sidecar).
- Nothing leaves your computer. There is no online step.

## Ratings and culling
Stars, pick/reject flags, colour labels and 2-up/4-up compare live in the shared **Library** (see [Ratings, flags and compare](culling-ratings.md)). They are available even when Image Studio is off.

## Not available yet
Layers, RAW files, AI tools and per-tag metadata editing are not part of this build.
