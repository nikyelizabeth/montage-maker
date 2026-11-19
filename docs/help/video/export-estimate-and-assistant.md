# Export estimate and the AI button

## Export estimate
Every studio bar that has **Export** shows an estimate chip just before it (expected file size and time). It is always visible, never only in a menu. Click the chip to open the full estimate details. On narrow windows the chip shortens but stays in the bar.

## Why is this export quick?
Open **Estimate details** in the Export window. The **How it’s made** line says how each file will be made; the **i** next to it gives the reason in one sentence:

- **Reused picture**: the picture is unchanged since an earlier export, so it is reused and only the sound is added. Nothing is re-encoded, so this is the quickest. This happens when you changed only the music or the sound.
- **Joined from rendered scenes**: every scene is already rendered; they are joined and copied without re-encoding.
- **Rendered**: the picture is new or changed, so the video is rendered.

When you export several files at once, each file is listed with its own line. If every file uses the same plan, the line is shown once as **All N files:** (for example **All 3 files: Made together**).

Some exports are always rendered: MKV and WebM files, and exports split into equal parts. Projects with overlays (such as text or images drawn over the picture) are estimated as **Rendered**, because the overlays are only drawn during the export; the export may still finish quicker than the estimate.

After changing only the music, the estimate says **Reused picture** and the time is short:

![How it's made: Reused picture, Mirage](images/estimate-strategy-reused-mirage.png)
![How it's made: Reused picture, Light](images/estimate-strategy-reused-light.png)
![How it's made: Reused picture, High contrast](images/estimate-strategy-reused-hc.png)

The reason, in the **i** popover:

![Reason for Reused picture in the popover](images/estimate-strategy-reason-popover.png)

## Also make: a smaller copy, vertical and square versions
When you export the **Whole** montage as one video, the Export window offers **Also make** under **What to export**:

- **Smaller 720p copy**: the same video 720 pixels high, saved as “*name* (720p)”. Offered when the video is taller than 720 pixels.
- **Vertical 9:16 crop**: the middle of the picture cut to a tall 9:16 frame at full height, for Shorts, Reels and stories, saved as “*name* (vertical)”. Offered when the video is wider than 9:16.
- **Square 1:1 crop**: the middle of the picture cut to a square (side = the shorter side of the finished frame), saved as “*name* (square)”. Offered when the video is not already square.

These crops are centred on the finished picture when no per-shot focus is set (CM-6). If a clip has a Vertical / Square focus override, that version is re-composed at 9:16 or 1:1 around the focus instead. The preview can switch 16:9 / 9:16 / 1:1 without changing the project’s export size. Automatic subject tracking is not offered. The extra files go into the same folder as the main file and follow the same “If the file exists” choice. Each one has the same sound, quality and chapters as the main file. **Export** then says how many files it writes (for example **Export 4 files**).

For a **Part** or **Each panel**, **Also make** stays in its place but is greyed out: its **i** says why, and your ticks are kept for when you go back to **Whole** (nothing extra is made meanwhile). It is not shown for several videos at once, or when the montage changes layout between scenes (or has inserted scenes).

![Also make disabled for Part, Mirage](images/export-versions-also-make-disabled-mirage.png)

With extra files, the size in the summary line and at the bottom of the window is the total, for example “≈ 3.1 MB for 3 files”. In **Estimate details**, **Video length** lists the size of each file (for example “1920×1080, 1280×720, 608×1080”), and the summary line names the same short encoder as the estimate (for example “NVIDIA NVENC” without the device name; the full device name stays in Estimate details).

In **Estimate details**, **How it’s made** lists each file (or one shared **All N files** line when every file uses the same plan):

- **Made together**: all the files are made in one pass over the panels, which is quicker than making them one by one. This needs enough free memory.
- **Rendered** with the reason “The graphics card encoder makes one version at a time” or “there is not enough free memory”: the files are made one after another, each from the start.

If an export with extra files stops, finished files are kept; when you resume, only the files that are not finished yet are made.

![Also make with both ticked and How it's made: Made together, Mirage](images/export-versions-mirage.png)
![Also make, Light](images/export-versions-light.png)
![Also make, High contrast](images/export-versions-hc.png)

## AI button
The **AI** button (brand gradient) sits at the right end of the bar, where the "···" button used to be. It opens and closes the Assistant panel. The button appears only when the Assistant is available for your profile; when it is hidden, nothing else moves. While the panel is open the button shows as pressed.

The **AI** button (brand gradient) sits at the right end of the Music Studio bar, in each theme:

![AI button, Mirage](images/estimate-ai-music-mirage.png)
![AI button, Light](images/estimate-ai-music-light.png)
![AI button, High contrast](images/estimate-ai-music-hc.png)

The estimate chip in the Video studio, Advanced mode:

![Export estimate chip, Video Advanced, Mirage](images/estimate-chip-video-advanced-mirage.png)
![Export estimate chip, Video Advanced, Light](images/estimate-chip-video-advanced-light.png)
![Export estimate chip, Video Advanced, High contrast](images/estimate-chip-video-advanced-hc.png)

The estimate chip in the Music Video studio (the studio tab named "Music Video", internally "Combined"), before **Export**:

![Export estimate chip, Music Video, Mirage](images/estimate-chip-music-video-mirage.png)
![Export estimate chip, Music Video, Light](images/estimate-chip-music-video-light.png)
![Export estimate chip, Music Video, High contrast](images/estimate-chip-music-video-hc.png)
