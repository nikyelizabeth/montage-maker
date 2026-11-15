# Jobs header and the media player

Jobs is where export progress lives after you start **Export video…** (the Deliver step in some other editors). See [Video editing tool names](editing-tool-names.md).

## Jobs header
The Jobs header groups its controls in the order you use them, and nothing was removed:

1. **Jobs**, the pop-out button and **Details…** (first group).
2. **Performance** and the line that says how many files and clips run at a time and which encoder is used.
3. **Hide app**, **When all jobs finish** and the note about the queue (background work). On narrow windows this group wraps onto its own line instead of running off the edge.

![The Jobs view in the Mirage theme at 1366 x 768, header in three groups](images/jobs-header-mirage.png)

## The Player page
The Player is a page like Library or Jobs. Open it from the page selector at the left of the studio bar (**● Player ▾**), from the **Player** tab on Home, with **Media > Media Player**, or with Ctrl K. It plays a video, sound, GIF or picture without a project; your project is not changed.

With nothing playing, the page offers **Open file…**, **From Library…** and a **Recent** list of what you played in this session. **Play** anywhere else in the app (a Library item, a finished job, **Play a file…**) also opens the Player page. Close the player with **✕** to return to the empty page.

![The Player page with nothing playing: Open file, From Library and Recent](images/player-page-empty-mirage.png)

While something plays, the picture fills the page and the **Playlist** sits on the right: every item with its length, the total time, and **Shuffle · Repeat · Clear**. Above the playlist are the position (for example 2 / 3), **⋯ Actions** (add to the project, Split / Trim, capture a frame…) and **✕**. The studio bar shows the item's name and **Compare A/B**; the status line at the bottom says what the Player is playing.

The transport is one row: previous, play/pause, next, the **Timecode** and **Duration** readout (click the timecode to see the frame number), **A–B loop**, speed, **Subtitles** (only when the video has subtitles), **Frame step** and **Volume**. Less-used controls are in **⋯** at the end of the row: Stop, Mark In / Out, Loop this item, Normalize volume, Fit / Fill, Zoom, Fullscreen and **Open in its own window**. Every one also has its key and is listed under **Media**.

![The Player page playing a queue: picture, playlist with lengths, one transport row](images/player-page-playing-mirage.png)

## Advanced Player (playlist, A–B, tracks, Compare)
These are live in a normal build — same Player page, no second player:

| What | Where | Keys / menu |
|---|---|---|
| **Playlist** (queue) | Right column while playing; Shuffle · Repeat · Clear | **Media › Playback**; Ctrl K: *Player: queue*, *repeat all*, *shuffle* |
| **A–B loop** | Transport pill **A–B loop**; marks set the ends | **A**; **Media › Playback › Player: A-B repeat** |
| **Audio track** | Transport / Audio when the file has more than one | **Media › Audio › Player: audio track**; Ctrl K |
| **Subtitles** | Transport pill when text subtitles exist | **Media › Audio › Player: subtitles** |
| **Compare A/B** | Studio bar **Compare A/B** (video / picture / GIF; not plain audio) | **Shift+C**; **Media › Compare** (layout Side/Wipe, sound A/B) |
| **Edit actions** | Playlist **⋯ Actions** and **Media › Send to** / **Marks** | Add to project, assign panel, Split / Trim, send marked range, capture frame, thumbnail, Library / Project Media, properties |

Compare stays on the Player: it does not change the open project. Mark In / Out and Send range add a clip only when you choose those actions (one undo step).

**Share review link** is not available yet (no review-link service in this build). The board may show it next to Compare A/B; do not expect a Share control in the studio bar. Cloud review links are a later Mirage Cloud step.

## The small floating player
**Play next** and **Add to player queue** (right-click in the Library or Project Media) keep you where you are: a small player floats at the bottom right of that page, under any confirmation message. It shows the picture and one row of controls; **☰** unfolds the queue, **⋯** has the other controls, and **Open Player** shows the queue on the Player page. It closes with **✕** and does not follow you to another page. The queue is kept, so open the Player page to carry on.

![The floating player on the Library page after Add to player queue](images/player-float-library-mirage.png)

## Settings search
See [Search settings](../settings/appearance.md#search-settings).
