# Photo merges

Combine several stills into **one new picture**: panorama, HDR merge, or focus stack. Sources are never changed. Progress and cancel live in the shared **Jobs** list.

Merges are available when the Image page is on (development flag).

## Modes

| Mode | What it does |
| --- | --- |
| **Panorama** | Stitches overlapping stills left-to-right (horizontal). Pick pictures in left-to-right order. |
| **HDR merge** | Blends exposure brackets with exposure fusion. |
| **Focus stack** | Keeps the sharpest regions from a focus bracket. |

Automatic feature-match warp for panorama (OpenCV WASM) is not in this build — see help coverage notes if a stitch needs more than a horizontal overlap blend.

## Use it

1. Open the **Image** page.
2. Press **Merge photos…** (or Ctrl K → **Merge photos…**).
3. Choose **Panorama**, **HDR merge** or **Focus stack**.
4. Press **Choose pictures…**, select at least two stills, then pick a **new** file name for the result.
5. Watch **Jobs** for progress. **Cancel** there stops the merge and removes any unfinished `.part` file.

Protected-library pictures are not merged to a plain file here (same rule as Image Studio export).

## Screenshots

![Merge photos dialog — Mirage](images/image-merges-mirage.png)

## Related

- [Image Studio](image-studio.md) — open, quick-edit, export
- [Sync edits](sync-edits.md) — copy edit settings to many pictures
