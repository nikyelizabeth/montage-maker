# Import OBS scenes

Live Studio can import an **OBS Studio scene-collection JSON** file you exported yourself. Montage Mirage never opens OBS, never loads OBS plugins or scripts, and never reads your OBS AppData folder on its own.

![OBS import report (Mirage)](images/live-obs-import-mirage-1366x768.png)

## How to import

1. In OBS, export or copy your scene collection as JSON (Scene Collection → Export, or copy the `.json` from your OBS config if you already exported it).
2. In Live Studio, click **Import OBS…**.
3. Choose that JSON file. Live shows a short report: what mapped, what was skipped, and what you still need to set up here.
4. Click **Add to Live** to append the mapped scenes and sources. Existing Live scenes stay; use **Undo** to reverse.

## What maps today

| OBS source | Live |
| --- | --- |
| Scene | Scene (layout guessed: single / side-by-side / picture-in-picture / grid) |
| Video capture device (`dshow_input` and similar) | Camera (re-pick the device in Live) |
| Display / monitor capture | Display |
| Window / game capture | Window |
| Image | Image (file path is not imported — re-link the picture) |
| Text (GDI+/FreeType) | Text (inline text only; text-from-file is skipped) |
| Browser source | Browser (URL is **not** loaded; use **Authorize** in Live) |

Everything else (media files, slideshows, groups, audio-only captures, NDI, third-party plugins, unknown types) is listed in the report and skipped.

## Safety

- Import is **user-initiated only** — you pick the file.
- Plugins, scripts, DLLs and remote URLs from the file are **never** executed or loaded.
- File paths from OBS are stripped; Live never stores a path-traversal string as a media reference.
- Stream keys or tokens in browser URLs are not copied into the project or shown in the report.
- Live Studio stays behind the `liveStudio` developer flag until it ships broadly.

## Limits

Live still enforces its own caps (sources and cameras). If the import would exceed them, the report says so and **Add to Live** adds only what fits. Colour and filter parity with OBS is soft: Live uses its own live-safe filter stack after import.
