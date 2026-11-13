# Performance panel and dropouts

The **Performance** panel shows where the audio engine spends its time while a song plays in Music Studio or the Music Video studio, and keeps a log of dropouts (clicks or gaps in the sound) with their likely cause and what to try.

Open it with **Tools > Performance…** or Command Search (*Performance*).

![The Performance panel while a song plays](images/performance-panel.png)

![The same panel in the Light theme](images/performance-panel-light.png)

## What it shows

- **Buffer** and **Rate**: the audio buffer size (in samples and milliseconds) and the sample rate of the open device.
- **Engine**: how much of the available time the engine needed for its audio buffers. Above 70 % it is marked with **!**.
- **Dropouts**: dropouts the audio device reported, and **late blocks** (buffers the engine finished too late).
- **Load per core**: the **Audio thread** and each **Worker** of [Processing threads](processing-threads.md). A bar turns amber at 70 % or more.
- A table with every **track**, **bus**, the **Master** and every hosted **plugin** (named with the track it sits on):
  - **Average** and **Peak**: the share of one audio buffer's time the track (or plugin) used. 100 % means it alone took all the time one buffer may take. A plugin above 90 % is marked with **!**. **<1 %** means a little work, **0 %** means none at all.
  - **Latency**: the plugin latency of the track or plugin, compensated by [plugin delay compensation](plugins.md#latency-and-cpu-in-the-mixer).
- **Sort by** Average (default), Peak, Latency or Name. Rows without a figure yet (shown as **–**) are listed last.

With many tracks or a long dropout log, the table and the log each scroll on their own (click them or press Tab to reach them, then use the arrow keys), so **Close** always stays in view.

![A busy project: the table and the dropout log scroll on their own](images/performance-panel-busy.png)

Figures update twice a second. Hosted plugins run in their own process, so their time is shown on their own row and not inside the track's or the engine's figure.

## Dropout log

Each dropout while the panel is open adds an entry, newest first, with the time of day, the song position, how many dropouts there were, the likely cause and suggestions:

| Cause | What it means | What to try |
| --- | --- | --- |
| **Plugin late** | A hosted plugin did not finish its buffer in time. | Run the plugin in its own process (isolation mode), freeze the track, raise the buffer. |
| **Disk** | Audio was not loaded in time. | Keep project media on a fast local drive and wait for loading to finish; raise the buffer. |
| **Track over budget** | One track (or the Master) took half a buffer or more by itself. | Freeze the track, raise the buffer; for a heavy plugin, isolation mode. |
| **Buffer too small** | The engine was busy (70 % or more) or the buffer is 128 samples or smaller. | Raise the buffer to the next size (shown), freeze the heaviest tracks. |
| **System** | The engine had time to spare: the driver or other software interrupted audio. | Close other busy programs, use a high-performance power plan, raise the buffer. |

**Clear** empties the log. The log is not saved with the project.

## Cost

The engine only measures tracks while this panel is open. Closed, nothing is measured beyond the counters the engine always keeps. With the panel open the measuring costs about 0.4 % of the engine's time on one thread and about 3 % with several processing threads (64 tracks with effects, measured on the development computer).

## Limits

- Dropouts are logged only while the panel is open.
- Video-only projects have no audio engine and never show figures.
