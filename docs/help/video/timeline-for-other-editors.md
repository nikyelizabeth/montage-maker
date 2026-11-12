# Timeline for other editors

**File › Export › Timeline for other editors…** saves the Video Studio timeline as a file another editor imports, so you can finish a cut there. **File › Export › Send timeline to…** does the same for an editor installed on this computer and starts it.

![File › Export with Timeline for other editors… and Send timeline to…](images/timeline-interchange-menu.png)

The file lists your clips, where they sit on the timeline, which part of each source file they use, and your markers. It does **not** contain any video: the other editor links to your media files where they are now. Keep them in place (or relink them there).

When the file is saved, a dialog says how many picture and sound tracks it has, which import menu to use in Resolve and Premiere Pro, and lists what your project uses that the format doesn't carry:

![Export timeline result: saved file, track count and what was not kept](images/timeline-interchange-result.png)

## Formats

Pick the format with the file type in the save dialog:

| File type | For | Notes |
|---|---|---|
| OpenTimelineIO (`.otio`) | DaVinci Resolve 18 or later, and any tool that reads OTIO | The fullest file: every panel and sound track, gaps, speed, dissolves and markers with colours. |
| Final Cut Pro 7 XML (`.xml`) | Adobe Premiere Pro, DaVinci Resolve and most editors | Every panel and sound track, speed and sound levels, markers (no colours). This is the older FCP 7 XML, not Final Cut Pro X's `.fcpxml`. |
| EDL (`.edl`, CMX 3600) | Any editor, colour and finishing tools | One picture track (panel 1) and the first two sound tracks, cuts only. |

## What goes across

| In Montage Mirage | OTIO | FCP 7 XML | EDL |
|---|---|---|---|
| Clips, their order and timing | Yes | Yes | Panel 1 only |
| Part of the source used (trims, splits) | Yes | Yes | Yes |
| Black filler clips and gaps | Gaps | Gaps | Gaps |
| Speed, reverse, freeze frame | Yes | Yes | Yes (M2 line) |
| Panels of a split screen | One video track each, panel 1 on top | One video track each | Panel 1 only |
| Music pieces (trim, order) | Yes | Yes | First two sound tracks |
| Crossfaded music | Two sound tracks, overlapping | Two sound tracks | First two sound tracks |
| Clip and music sound level | Kept as a note | Yes (Audio Levels) | No |
| Music fade in / out | Kept as a note | No | No |
| Panel sound (when the mixer plays it) | One sound track per panel | Yes | First two sound tracks |
| Dissolve and fade between clips | Yes (dissolve) | No (cut) | No (cut) |
| Markers | Yes, with colour and note | Yes, with note | No |

## What does not go across

These stay in Montage Mirage; the result dialog lists the ones your project uses:

- Split-screen layout: panel position and size (each panel is its own track instead).
- Filters, colour looks, scene filters, keyframes (position, scale, rotation, opacity, crop), crop and flip.
- Overlays, overlay layers, titles and text scripts, the background colour.
- Stylised transitions (spiral, zoom, wipes and so on) become cuts.
- Held last frames: the clip ends on its last source frame instead.
- EQ, music volume keyframes, the master level, limiter and master EQ.
- Intro, outro and break scenes (title cards) become gaps.
- Reversed and frozen clips are silent, as in Montage Mirage.

## Send timeline to…

**Send timeline to…** lists DaVinci Resolve and Adobe Premiere Pro when they are installed in their usual place; each row says which file it writes and that it starts the editor (for example "OTIO file · starts DaVinci Resolve"). The first editor is selected when the list opens: press Enter to pick it, Tab to reach Cancel, Esc to close. Pick one: Montage Mirage asks where to save the file (OTIO for Resolve, FCP 7 XML for Premiere), starts the editor and shows the file in Explorer. If neither is installed, the dialog says so and points to **Timeline for other editors…**.

![Send timeline to: the editors found on this computer](images/timeline-interchange-send.png)

![After sending: the saved file and the import menu to use in the editor](images/timeline-interchange-send-result.png)

In the editor:

- **DaVinci Resolve:** open a project, then **File › Import › Timeline…** and choose the file.
- **Adobe Premiere Pro:** open a project, then **File › Import…** and choose the file.

Montage Mirage never changes the other editor's settings and never installs anything. Adobe Media Encoder and HandBrake are found too but not offered yet (they take a finished video, not a timeline).

## Protected projects and protected media

A timeline file is not encrypted and lists file names. A protected project, a Private window or an app with encryption turned on therefore refuses both commands with an explanation; nothing is written. Protected Library items in a normal project are left out of the file (a gap), and their names never appear in it; the result dialog counts them.

## Shortcuts

No dedicated shortcut. Press Ctrl+K and type "timeline".
