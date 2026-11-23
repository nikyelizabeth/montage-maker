# Timeline interchange (import and export)

Move a whole sequence between Montage Mirage and another editor using open interchange files. Media stay on disk where they are; the file only describes clips, tracks, timing and markers.

## Export

**File › Export › Timeline for other editors…** (or Ctrl K → Export timeline) saves:

| Format | Extension | What it carries best |
|---|---|---|
| OpenTimelineIO | `.otio` | Tracks, gaps, speed, dissolves, markers |
| XML interchange (FCP 7 / xmeml) | `.xml` | Tracks, speed, sound levels, markers |
| FCPXML | `.fcpxml` | Primary spine (top picture track) |
| EDL (CMX 3600) | `.edl` | Panel 1 picture + first two sound tracks |

**File › Export › Send timeline to…** saves in a format an installed editor understands and starts that editor.

Protected projects and encryption block export: the file is plain text and would list file names.

## Import

**File › Import › Timeline from other editors…** opens an `.otio`, `.xml`, `.fcpxml` or `.edl` file into the current project (one undo step). Clips are linked to the same media paths; anything that cannot be found appears in a **missing media** list so you can relink.

**What is checked on import:** the file is read as safe XML or JSON (size limit, no external entities, no web addresses). Each media reference is checked once to see whether the file exists on a local drive. Network paths (`\\server\share\…`, `//server/share/…`, `file://server/…`) are never opened, checked or probed, because that could send your Windows sign-in to whoever wrote the file. They appear in the missing media list marked "network path — relink manually"; choose the file yourself to relink it.

Import is refused while the project is protected or encryption is on.

## Round-trip

1. Export a timeline (for example as `.xml` or `.otio`).
2. Edit or leave it as-is.
3. Import it again (or into a new project).
4. Export once more — clip order, timing, source in/out and speed should match for what that format carries.

Unsupported features are listed in the result dialog (never dropped silently).

## Related

- Longer export notes and per-format tables: [Timeline for other editors](timeline-for-other-editors.md)
- Card ingest / dual-system sync / Library conform: [Offload a card](card-offload.md), [Sync camera clips](ingest-sync.md), [Conform offline items](ingest-conform.md)

## AAF and OMF (not available)

**AAF** and **OMF** are not offered for import or export in this build. The AAF capability stays off: no licence-clean library was verified for shipping, so the feature is deferred (see deferred-features / DEPENDENCIES “AAF (not adopted)”). `.aaf` files are not recognised as a timeline interchange format. Do not expect an AAF menu item. Use OTIO, FCPXML, EDL or XML interchange above when you need another editor.
