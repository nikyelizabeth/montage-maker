# Subclips and chapter markers

Save a named part of a library clip without cutting the file, and turn timeline markers into chapters (including description chapter lists for video platforms).

## Subclips

1. Open a clip in the **source monitor** (right-click › **Open in source monitor**, or Alt+double-click).
2. Mark **In** (I) and **Out** (O).
3. In the Media list, right-click the clip › **Create subclip from In/Out**.

![Media library with a seeded subclip (Mirage)](images/subclips-library-mirage.png)

![Create subclip from In/Out on the card menu (Mirage)](images/subclips-library-menu-mirage.png)

The Media card shows a **Subclips** badge and a child row for each range (name, times, **Subclip** badge, **Add**, ✕). The same source file is used; nothing is written beside it. Protected clips keep subclips inside the encrypted project.

- **Add** on a subclip row inserts that range on the timeline at the playhead (trimmed In and length).
- Drag the subclip row to start a drag that carries the range (timeline drop uses the parent clip until a later wiring lands; use **Add** for a reliable insert).
- **✕** removes only the named range.

Missing files keep their subclips. After you relink a shorter file, Out points past the end are clamped.

## Range markers on the timeline

Markers already support an optional end (a range). Named ranges appear as a strip above the time ruler.

In **Markers…** (Command Search › Markers), or the same actions via Command Search (**Set In (program)**, **Set Out (program)**, **Range from I/O**, **Copy chapter list (video platforms)**):

1. **Set In** / **Set Out** remember the program playhead (session only). The panel shows each time, or **not set**.
2. **Range from I/O** adds a range marker from those times (disabled until both are set with Out after In).
3. Or open a marker’s details › **Range to playhead**.

**Create subclip from In/Out** is also in Command Search (same action as the Media card menu).

![Markers panel with Set In / Set Out / Range from I/O and chapter-list export (Mirage)](images/subclips-markers-mirage.png)

Light theme:

![Markers panel (Light)](images/subclips-markers-light.png)

## Cue list and client notes

In **Markers…**, filter the list by colour (chips under the header). Export and copy use the same filter.

| Action | What you get |
|---|---|
| **Export CSV…** / **Copy CSV** | Excel-safe UTF-8 CSV (BOM): name, start/end/duration in seconds, clock times, project timecode (`HH:MM:SS:FF`, drop-frame `;` at 29.97/59.94), colour hex + name, note. Cells that start with `= + - @` are quoted so spreadsheets do not treat them as formulas. |
| **Export text…** / **Copy text** | One cue per line (`0:12.500 → 0:15.000  Name (note)`). |
| **Client notes…** / **Copy notes** | Review layout: project timecode, title, colour name, and the note on the next line. |
| **Copy chapter list…** / **Chapter list file…** | Description chapter lines for video platforms (see below). |

Timecode columns use the project frame rate. A marker list file is not encrypted even in a protected project — you are asked before saving.

## Chapters when you export

Timeline markers are written into MP4/MKV as chapters on export (unchanged).

For a video-platform description chapter list, use **Copy chapter list…** or **Chapter list file…** in the Markers panel. Each line is `0:00 Title` (or `h:mm:ss` when the time is an hour or more). Documented platform rules (shown as tips if not met; the text is still produced):

- first chapter at **0:00**
- at least **three** chapters
- neighbouring starts at least **10 seconds** apart
