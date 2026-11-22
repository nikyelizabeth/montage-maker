# Sync edits

Copy the **quick-edit settings** from one picture and apply chosen parts to many others. Originals are never changed — only the non-destructive edit stack beside each picture is updated. Large batches run through the shared **Jobs** list (progress and cancel), not a second runner.

## Copy and sync

1. Open a picture on the **Image** page and set Turn, Crop, Adjust and/or Filter.
2. Press **Copy settings** (optional — Sync can also use the open picture as the source). **Copy settings** stays disabled until the open picture has edits; it never claims “Settings copied” for an empty stack.
3. Press **Sync edits…** (also disabled until there is something to sync).
4. Tick only the settings to copy (for example **Adjust** and **Filter**, leave **Crop** unticked).
5. Press **Choose pictures…** and select the targets.
6. Jobs shows progress; Cancel there stops the batch. Each target keeps any settings you did not tick.

Only settings the source actually has are listed. The source picture is skipped if you select it again.

## What is not copied

- Camera / GPS metadata (see export on [Image Studio](image-studio.md))
- Ratings, flags and colour labels (those live in the [Library](culling-ratings.md))
- Pixel data — sync never rewrites or exports files

## Related

- [Image Studio](image-studio.md) — open, quick-edit, export
- [Ratings, flags and compare](culling-ratings.md) — Library culling

## Screenshots

![Sync edits checklist — Mirage](images/image-sync-edits-mirage.png)
