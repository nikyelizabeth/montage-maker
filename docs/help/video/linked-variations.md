# Linked variations

A **variation** is a version of your project for another use (for example a vertical cut). It follows the master project and stores only your own changes. Nothing is copied and no media is duplicated.

## Open and make one

- File → **Variations** → **Variations…** (or Ctrl K → **Variations…**) opens the list.
- **New variation…** asks for an optional name and a kind: YouTube 16:9, Vertical 9:16, Square teaser 1:1, Lyric video, Clean version or Custom.
- Once a variation exists, a switcher appears in the studio bar. Ctrl K → **Next variation** cycles the preview through the variations and the master.

## What follows the master

- Edits you make in the master reach every variation, unless that clip is overridden in the variation.
- In the inspector, the **Variation** section shows the clip state: *Inherited*, *Overridden* or *Left out*. Set a **Length** for this variation only, or press **Reset to master** (Ctrl K → **Reset clip to master**) to follow the master again. One undo step each.
- Other inspector sections edit the master.

## Conflicts

If a clip changed in the master and in the variation, it is a conflict. The studio bar shows a **“n conflict(s)”** button; **Check against master** in the manager lists them too.

Each row names the clip (media · panel · time) and shows **Master** and **Mine** values. Choose **Keep mine** or **Take master**. Undo brings the conflict back.

## Rename, duplicate, delete

The manager also offers **Rename**, **Duplicate** and **Delete…**. Delete asks first, removes only that variation, and keeps the master and all media. Undo restores it.

## Limits

- The preview keeps the master’s frame. A variation with a 9:16 frame is labelled “preview shows master”; the frame is not applied in the preview.
- Ready-made templates (YouTube, TikTok/Reels, lyric video, teaser, clean version) and reframing exist as building blocks but have no screen yet; reframing is manual only. There is no automatic smart reframe, no short-form auto-cut and no language-version screen.
- Protected projects keep variations inside the encrypted project.

## Related

- [Export variations](export-variations.md)
- [Project branches](project-branches.md)
