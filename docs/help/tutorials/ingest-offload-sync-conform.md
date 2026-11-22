# Offload a card, sync sound, and conform offline items

This tutorial is the newly possible **J4** ingest / conform stage: verified card copy, optional dual-system sound analysis, and Library conform when paths go offline. It is **not** a full multicam production course, not Music LTC/MTC machine sync, and not AAF interchange.

Use your own card dump or folder of camera files. **No Open-demo** montage ships these steps (the existing demo remains music-only).

## Steps

1. Put a **copy of practice media** on a folder that stands in for a card (never use the only copy of irreplaceable originals for a first try). Keep the real card read-only in your head: Montage will not delete it, but you should still practice on disposable files.
2. **File › Import › Ingest: offload a card…**. Choose the practice folder as the card, choose a destination on disk, then **Copy and verify**. Confirm the report shows verified copies and that the source folder is unchanged. Eject is optional and only appears when everything verified. See [Offload a card](../video/card-offload.md).
3. Import the destination files into the Library (**Leave them where they are** is fine for linked paths).
4. Optional — dual-system sound: **File › Import › Sync camera clips with recorder audio…**. Choose camera clips and recorder WAVs, **Analyse**, and read the table. Matched rows show an offset; ambiguous rows say **Nothing was applied**. This build does **not** place the audio on the timeline yet. See [Sync camera clips](../video/ingest-sync.md). Do **not** open Settings › Timecode sync for this — that is LTC/MTC between machines ([Timecode sync](../music/timecode-sync.md)).
5. Let Library prepare run for an item that gets a proxy when your settings ask for one. Proxy **binding** is automatic when a content hash exists; there is no separate proxies dialog. See [Ingest proxies](../video/ingest-proxies.md).
6. To practise conform: rename or move one linked original so the Library item goes offline, then **Conform to originals…**, pick the folder that still holds the file, read the preview, **Conform N items**, then **Undo conform** once. See [Conform to originals](../library/conform-to-originals.md) and [Ingest conform](../video/ingest-conform.md).

## Limits

- **Never-delete-source:** offload only reads the card; conform does not move or delete files either.
- Sync analysis does not yet apply offsets to timeline clips.
- **AAF** is not available (licence deferred). Use [Timeline interchange](../video/interchange.md) for OTIO / FCPXML / EDL / XML instead.
- Journey stage remains **partial** until a timed real multi-camera ingest → sync-apply → cut → export pass is measured.

## Shortcuts used

| Step | Keys / control |
|---|---|
| Offload | **File › Import › Ingest: offload a card…** or **Ctrl+K** |
| Sync analyse | **File › Import › Sync…** or **Ctrl+K** (`media.ingestSync`) |
| Conform | Library bar **Conform to originals…** or **Ctrl+K** (`library.conform`) |
| Undo conform | Library bar **Undo conform** (right after a conform) |
