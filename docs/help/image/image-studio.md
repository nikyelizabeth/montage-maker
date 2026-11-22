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
- **Quick edit** sits beside the picture: **Crop**, **Adjust** and **Filter**. Nothing is written to the original.
  - **Crop:** **Turn left** / **Turn right**, a **Shape** (Free, 1 : 1, 4 : 3, 3 : 2, 16 : 9) and Left, Top, Width and Height sliders.
  - **Adjust:** exposure, contrast, highlights, shadows, whites, blacks, temperature, tint, saturation and vibrance. These are the same colour adjustments as the Video studio's colour grade. Double-click a slider to reset it.
  - **Filter:** Sepia, Black and white, Warm, Cool or Negative, with a strength slider. They use the same formulas as the video filters.
  - **Show original** flips between the original and your edited picture. **Reset edits** clears everything.
  - Your edits are remembered for that picture on this computer, so reopening it brings them back. **Export as new file** applies them to a new file; the original stays as it was.

  ![Quick edit, Adjust tab](images/image-quick-edit-adjust.png)
  ![Quick edit, Crop tab](images/image-quick-edit-crop.png)
- A picture kept in a protected area is not exported to a plain file here.
- Exported files carry no camera or location data (the picture is turned upright first).
- Nothing leaves your computer. There is no online step.

## Not available yet
Layers, retouching, culling, metadata options, RAW files and AI tools are not part of this build.
