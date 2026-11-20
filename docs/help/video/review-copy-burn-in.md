# Review copy burn-in

Burn-in adds timecode, clip or scene names, free text and an optional watermark on an exported video so reviewers can see where they are in the cut. It is **off by default** and never changes a normal export.

## Use it

1. Open **File › Export video…** (or **Export video** in the studio bar).
2. Switch to **Advanced**.
3. Open **Review copy**.
4. Turn on **Burn-in on this export** (Timecode starts as **Project timecode**; you can change or turn it off). Choose what else to show (source timecode, clip name, scene name, free text, watermark text or image). Help for defaults and preview matching is behind the **?** next to the Review copy heading.
   - **Watermark image**: press **Choose…** and pick a PNG, JPG, WebP or BMP picture (protected Library items cannot be used). **Clear** removes it. The image goes in the chosen **Position** corner, at the chosen size and opacity, in the preview and in the file.
   - **Size** and **Opacity** are sliders in percent: Size 5 to 100 % of the picture's shorter side (default 12 %), Opacity 0 to 100 % in steps of 5 (default 35 %). Double-click a slider to return to its default; arrow keys step, Shift+arrow steps finer.
5. The suggested file name includes **Review copy** while burn-in is active.
6. Export as usual. Jobs queues the same way as any other export.

![Export Advanced › Review copy with burn-in on](images/export-burn-in-mirage.png)

## Behaviour

| | |
|---|---|
| Default | Off — normal exports are unchanged |
| Timecode | Project time, or source time when the clip under the playhead has one; 23.976 and drop-frame 29.97 / 59.94 are supported |
| Preview | While these export settings are on, the program monitor shows the same labels the file will get |
| Range and parts | A range or equal-parts export shows the labels of its own timeline frames (a range from 0:10 starts at 0:10) |
| Order | Burn-in goes on last, over picture modulation, so it is never blurred or moved (preview and file) |
| Length | One image is made per label change; a running timecode needs one per frame, so it is limited to about 2 hours at 30 fps per export and needs free temp space (you are told how much if it is missing) |
| Method | Labels are drawn (same path as titles) and overlaid; the FFmpeg build does not use `drawtext` |

Protected projects keep burn-in frames in the job’s private work folder like other export overlays.
