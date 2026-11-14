# Media tools

Convert and Split / Trim share one **Media tools** window: add files, optionally cut, choose keep-format or convert, and watch the queue. Home, the page selector and Ctrl K still open **Convert** or **Split**; both land in this window when Media tools is on.

## Use it
1. Open **Convert** or **Split** from Home, the page pill, or Ctrl K.
2. Drop files into **Files** (left), or use **From Library…** / Convert’s file picker. Select a file to open it in **Cut**.
3. On **Cut**, trim or split with the existing Split / Trim tools. Smart-split suggestion chips stay disabled until those detectors are wired; the live per-part time / size / disk estimate appears when Split has an estimate.
4. On **Output**, choose **Keep format** or **Convert**. Tick **Also make** chips that already have a Convert engine (WAV, fit-inside aspect sizes, GIF). Thumbnail still-frame convert is not available yet — use Player › set as thumbnail for Library. **Per part** lists each planned Cut piece with time and size once a file is open in Cut. Keep-metadata is stored on the recipe; chapters / captions / loudness stay disabled — hover or open **?** for why until those engines exist. The status strip says **Media tools** while this window is open (not Video Studio).
5. **Export all** or **Apply to all** queues Convert (when selected) and Also-make jobs into Jobs. Split / Trim still queues from the Cut workspace’s own action. Open **Jobs** from the Queue strip.

A trim-then-convert path is designed for at most five clicks inside the window (add file → Cut → Output → pick Convert → Export).

## Shortcuts
No dedicated Media tools shortcut. Use the registered **Convert** / **Split** commands and Ctrl K.

## Limits and troubleshooting
- Media tools does not rewrite encoders: Convert and Split jobs are the same as before.
- Smart split (scene / silence / chapters / music start), YouTube chapters file, speech captions and loudness normalisation are shown disabled with reasons until their engines land.
- **GIF in builds without a GIF encoder:** some builds of Montage Mirage do not include GIF output. There, **MP4/video → GIF** in Convert is listed as “(not in this build)” and can’t be picked, the **GIF** Also-make chip is disabled, and Extract & Convert offers no GIF format (a download that asked for GIF is kept as it is). Hover the item for the reason. A saved Convert preset or recipe that used GIF switches to **Video → WebM (VP9)** and says so. Convert to MP4 or WebM instead; GIF → MP4 still works.
- Aspect “Also make” chips fit the video inside the named box; they do not crop or reframe yet.
- Protected / Private Browsing rules for media are unchanged.

## Interface levels
Quick / Standard / Pro do not hide Media tools data. Recipes are saved on the profile (`mediaToolsRecipes`), not in the project file.

## Evidence
![Media tools board at 1440×900, Mirage theme](images/media-tools-mirage.png)

![Media tools in a build without GIF output: the GIF chip is disabled](images/media-tools-public-safe-gif.png)

Harness: `planning/app/checks/ux-media-tools-fidelity.mjs`; GIF unavailable: `planning/app/checks/ux-public-safe-gif-convert.mjs` (after `npm run build:public-safe`). (1440×900 Mirage / Light / High contrast). Side-by-side: `planning/reports/fidelity/media-tools-side-by-side.png`. Board target: `planning/designs/concept/MediaToolsV2.png`.
