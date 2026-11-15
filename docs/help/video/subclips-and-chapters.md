# Subclips and chapter markers

Save a named part of a library clip without cutting the file, and turn timeline markers into chapters (including YouTube description lines).

## Subclips

1. Open a clip in the **source monitor** (right-click › **Open in source monitor**, or Alt+double-click).
2. Mark **In** (I) and **Out** (O).
3. In the Media list, right-click the clip › **Create subclip from In/Out**.

![Media library with clip context menu (Mirage)](images/subclips-library-mirage.png)

The Media card shows a **Subclips** badge and a child row for each range (name, times, **Subclip** badge). The same source file is used; nothing is written beside it. Protected clips keep subclips inside the encrypted project.

- **Add** on a subclip row inserts that range on the timeline at the playhead (trimmed In and length).
- Drag the subclip row to start a drag that carries the range (timeline drop uses the parent clip until a later wiring lands; use **Add** for a reliable insert).
- **✕** removes only the named range.

Missing files keep their subclips. After you relink a shorter file, Out points past the end are clamped.

## Range markers on the timeline

Markers already support an optional end (a range). Named ranges appear as a strip above the time ruler.

In **Markers…** (Command Search › Markers):

1. **Set In** / **Set Out** remember the program playhead (session only).
2. **Range from I/O** adds a range marker from those times.
3. Or open a marker’s details › **Range to playhead**.

![Markers panel with Set In / Set Out / Range from I/O and YouTube export (Mirage)](images/subclips-markers-mirage.png)

Light theme:

![Markers panel (Light)](images/subclips-markers-light.png)

## Chapters when you export

Timeline markers are written into MP4/MKV as chapters on export (unchanged).

For a YouTube description, use **Copy YouTube…** or **YouTube file…** in the Markers panel. Each line is `0:00 Title` (or `h:mm:ss` when the time is an hour or more). Documented platform rules (shown as tips if not met; the text is still produced):

- first chapter at **0:00**
- at least **three** chapters
- neighbouring starts at least **10 seconds** apart

A marker list file is not encrypted even in a protected project — you are asked before saving.
