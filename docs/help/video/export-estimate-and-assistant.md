# Export estimate and the AI button

## Export estimate
Every studio bar that has **Export** shows an estimate chip just before it (expected file size and time). It is always visible, never only in a menu. Click the chip to open the full estimate details. On narrow windows the chip shortens but stays in the bar.

## Why is this export quick?
Open **Estimate details** in the Export window. The **How it’s made** line says how each file will be made; the **i** next to it gives the reason in one sentence:

- **Reused picture**: the picture is unchanged since an earlier export, so it is reused and only the sound is added. Nothing is re-encoded, so this is the quickest. This happens when you changed only the music or the sound.
- **Joined from rendered scenes**: every scene is already rendered; they are joined and copied without re-encoding.
- **Rendered**: the picture is new or changed, so the video is rendered.

When you export several files at once, each file is listed with its own line.

Some exports are always rendered: MKV and WebM files, and exports split into equal parts. Projects with overlays (such as text or images drawn over the picture) are estimated as **Rendered**, because the overlays are only drawn during the export; the export may still finish quicker than the estimate.

After changing only the music, the estimate says **Reused picture** and the time is short:

![How it's made: Reused picture, Mirage](images/estimate-strategy-reused-mirage.png)
![How it's made: Reused picture, Light](images/estimate-strategy-reused-light.png)
![How it's made: Reused picture, High contrast](images/estimate-strategy-reused-hc.png)

The reason, in the **i** popover:

![Reason for Reused picture in the popover](images/estimate-strategy-reason-popover.png)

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
