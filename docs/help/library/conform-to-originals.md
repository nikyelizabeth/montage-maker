# Conform to originals

Point Library items that are offline (their original file is missing or was moved) at the original files in a folder you choose. You see what will match and why before anything changes, then conform the matched items in one step. Undo puts them back.

Only the saved location of each item changes. No files are moved, copied or deleted, in the folder you pick or anywhere else.

## Use it
1. In the Library tab, select the items to conform, or select nothing to check every missing linked item.
2. Click **Conform to originals…** in the Library bar (or press Ctrl K and run "Library: Conform to originals..."). Choose the folder that holds the original files.
3. Read the preview. Each row shows the item, where it would point, and how it matched (same content, reel + timecode, or name). Rows that were refused show the reason.
4. Click **Conform N items** to apply the matched rows. The app reports how many items were conformed.
5. To put them back, click **Undo conform** in the Library bar. It restores the previous locations of the items you just conformed.

Conform works on items that are linked by path (added with "Leave them where they are"). Items that were copied into the Library are already stored there and are not offered.

## How items are matched
The app checks each offline item in this order and uses the first step that finds a candidate:

1. **Same content.** The file's content matches the item's stored fingerprint. This is the strongest match.
2. **Reel and start timecode.** The file has the same reel name and start timecode as the item.
3. **Clip name.** The file has the same name (without its extension). A same-name file is accepted by name only when no fingerprint or length is stored for the item, for example for still images. When a fingerprint or length is known and the file differs, the match is refused.

The app never picks a file just because it came first. If two originals fit the same item, the row is marked **ambiguous**, nothing is chosen for it, and it is not conformed. If a file with the right name is not the same file, the row is marked **mismatched**. If no file is found, the row is marked **missing**.

## The preview
- **matched**: will be conformed when you click the button.
- **ambiguous**: two or more originals fit. Move the one you want into its own folder, or conform it another way, and run conform again.
- **mismatched**: a file with the right name exists, but it is not the same file. It is not conformed.
- **missing**: no original was found in the folder. Pick a different folder, or use Relink.

The button is disabled when nothing matched, so nothing can be applied.

## Limits
- Conform changes the Library's saved locations only. Your files stay where they are.
- Same-name matching for items without a stored fingerprint cannot tell a renamed copy from the original. Check the preview rows before you conform.
- Conform in the Library does not change any project timeline. Conforming a slow-motion clip to a project rate is a different feature: see [Slow-motion conform](../video/slow-motion-conform.md).
- Interchange round trips (exporting to and re-importing from another editor) are not part of this feature.
- The Library must be unlocked. Items in protected folders are saved through the same encrypted path as any other Library change.

## Troubleshooting
- **"Nothing matched safely."** Choose the folder that holds the originals, or check that the file names and timecodes still match what the item was made from.
- **Ambiguous rows.** Two files fit one item. Nothing is chosen for you. Keep only the file you want in the folder you pick and run the check again.
- **Wrong result after applying.** Click **Undo conform** straight away. If you have since made other changes, the button may no longer be there; restore the item's location with **Relink** instead.

## Shortcuts
- Ctrl K, then "Library: Conform to originals..." (command `library.conform`). No dedicated key.

## Interface levels
Quick and Advanced show the same dialog and the same results. The preview lists every row; Advanced does not show more or fewer matches.

## Evidence
Captured from the app-check harness with fixture files (CF-conform, 2026-11-22), Quick mode.

Preview: two items matched by name, one ambiguous (two originals with the same clip name), one missing.

![Conform to originals preview, Quick mode](images/cf-conform-preview-quick.png)

After Conform: the matched items point at the originals and the Library shows "Conformed 2 items to originals" with the Undo conform button in the bar.

![Library after conform, Quick mode](images/cf-conform-applied-quick.png)
