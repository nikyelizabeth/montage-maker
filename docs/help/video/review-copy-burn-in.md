# Review copy burn-in

Burn-in adds timecode, clip or scene names, free text and an optional watermark on an exported video so reviewers can see where they are in the cut. It is **off by default** and never changes a normal export.

## Use it

1. Open **File › Export video…** (or **Export video** in the studio bar).
2. Switch to **Advanced**.
3. Open **Review copy**.
4. Turn on **Burn-in on this export**, then choose what to show (project or source timecode, clip name, scene name, free text, watermark text or image).
5. The suggested file name includes **Review copy** while burn-in is active.
6. Export as usual. Jobs queues the same way as any other export.

![Export Advanced › Review copy with burn-in on](images/export-burn-in-mirage.png)

## Behaviour

| | |
|---|---|
| Default | Off — normal exports are unchanged |
| Timecode | Project time, or source time when the clip under the playhead has one; 23.976 and drop-frame 29.97 / 59.94 are supported |
| Preview | While these export settings are on, the program monitor shows the same labels the file will get |
| Method | Labels are drawn (same path as titles) and overlaid; the FFmpeg build does not use `drawtext` |

Protected projects keep burn-in frames in the job’s private work folder like other export overlays.
