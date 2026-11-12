# JPEG 2000 masters

A **JPEG 2000 master** keeps every frame of your montage as its own JPEG 2000 picture, lossless unless you choose otherwise, with uncompressed sound. Use it to archive a finished montage or to hand it to a finishing or archive workflow that asks for JPEG 2000. It is not for playing: most players can't open it and the files are very large. For sharing, use MP4; for another editor, use Edit master (MOV).

It is offered in the development (private) builds only.

## Make one

1. Open **Export video** and switch to **Advanced**.
2. In **Format and encoder**, choose **JPEG 2000 master**. Its options replace the Quality list:

![Export window, Advanced view, JPEG 2000 master and its options](images/j2k-master-options.png)

| Option | Choices | What it does |
|---|---|---|
| Quality | **Lossless** (default) / Visually lossless | Lossless uses the reversible 5/3 wavelet: every pixel of the master comes back exactly. Visually lossless uses the 9/7 wavelet at a fixed high quality and is about 40% smaller (measured, see below). |
| Save as | **Image sequence** (default) / MXF file | A folder with one picture per frame and a WAV sound file, or one MXF file holding pictures and sound. |
| Bit depth | 8, 10, **12** (default), 16-bit | Bits per colour channel. |
| Colour | **RGB** (default) / Cinema colour X′Y′Z′ (from Rec.709) | RGB keeps the picture's colours. Cinema colour converts the Rec.709 picture to X′Y′Z′ (see below). |
| Picture files | **.jp2** (default) / .j2c | Image sequence only. `.jp2` files have a header and open in image apps; `.j2c` is the bare codestream. |

The size estimate at the bottom of the window follows the Quality and Bit depth you pick.

3. Choose **Export**. Sound is always uncompressed PCM, 24-bit, 48 kHz (the Audio section says so; there is nothing to set).
4. When it finishes, the **Done!** window names what was made. For an image sequence it offers **Open folder** and **Show in folder** (a folder of pictures can't be played or cut); an MXF file has the usual Play and Show in folder buttons.

![Done window after an image-sequence export: the folder is named, with Open folder and Show in folder](images/j2k-master-done.png)

What you get, for an export named *Film*:
- **Image sequence:** a folder `Film_j2k` holding `Film_000001.jp2`, `Film_000002.jp2` … (one per frame, numbered from 1) and `Film.wav` when the montage has sound.
- **MXF:** one file `Film.mxf`.

The files appear only when every frame is written: while the export runs it writes under a `.part` name, and a stopped or failed export leaves nothing that looks finished. If you replace an earlier sequence of the same name, only that export's own picture and sound files in the folder are replaced; other files you put there stay.

## Cinema colour (X′Y′Z′)

![Cinema colour chosen: 12-bit and .j2c are fixed, with the reason](images/j2k-master-cinema-colour.png)

**Cinema colour X′Y′Z′ (from Rec.709)** converts the montage's Rec.709 colours to the X′Y′Z′ colour encoding cinema projection uses (gamma 2.6, 48 cd/m² white). It is always 12-bit, and an image sequence uses `.j2c` files: a `.jp2` header would label the pictures as RGB. The window sets both, dims the two locked choices and says why in one line.

This is a colour conversion of an ordinary Rec.709 picture, not a cinema grade, and the result is **not a DCP**: there is no packaging, encryption, subtitles or reel structure, and no check against cinema delivery rules. Use a dedicated mastering tool for cinema delivery.

## Limits

- The master is SDR (Rec.709). With HDR on, the Colour and HDR section says the format can't take it.
- One master per export: equal parts and the "Also make" versions (720p, vertical) are not available for it.
- An image sequence is a folder, so it can't go into the Library; choose MXF for a Library export, or export to a folder.

## How big and how fast

Measured on this development PC (Intel Core i9-10900K, 20 threads), 60 seconds of 1920×1080 at 25 fps (1,500 frames), 12-bit RGB:

| What was exported | Lossless sequence | Lossless MXF | Visually lossless sequence | Visually lossless MXF |
|---|---|---|---|---|
| A real montage export (four test photos in a 2×2 layout, the whole export job) | 50.8 s, 181 MB | 43.8 s, 181 MB | 55.5 s, 103 MB | 62.5 s, 105 MB |
| The JPEG 2000 step alone on very detailed footage (test pattern with film grain, a worst case) | 159 s (9.4 frames/s), 9.08 GB | 158 s (9.5 frames/s), 9.08 GB | 175 s (8.6 frames/s), 5.74 GB | 169 s (8.9 frames/s), 5.75 GB |

Size depends almost entirely on how detailed each picture is: flat graphics and soft photos are small, fine detail and grain are large (about 6 MB per 1080p frame lossless). Plan for several GB per minute for camera footage. MXF and an image sequence are the same size.

## Import JPEG 2000

**Media › Import files…** takes JPEG 2000 stills (`.jp2`, `.j2k`, `.j2c`) as photos and `.mxf` files as videos, including the masters made here. They get a thumbnail in the media list and play in the Preview through a preview copy, because the app's preview can't decode JPEG 2000 directly.

![A .jp2 still and a JPEG 2000 MXF imported, with thumbnails](images/j2k-import-media.png)

![The Preview showing the .jp2 still (left) and the MXF (right)](images/j2k-import-preview.png)
