# Burn files to a data disc

Put finished exports, a project folder or any other files on a blank CD, DVD or Blu-ray disc that opens on any computer.

Open it with **File › Export › Burn to disc…** (in every studio), or press **Ctrl K** and type *Burn to disc*.

![Burn to disc dialog with the label "Mirage Show", the file notes.txt and the folder Show Clips (2 files, 298 KB), the size line "2.3 MB of 703 MB (smallest disc: CD (700 MB)) · ISO 9660 + Joliet + UDF", the note "ISO image saved: Mirage Show.iso (1.4 MB)" and no disc writer found, so Burn is unavailable](images/burn-data-disc-ready.png)

## Step by step

1. Click **Add files…** or **Add folder…** and choose what goes on the disc. Each item shows its size (folders also their file count); **×** removes it.
2. Type a **Disc label**. The line under it shows the label as it will be written.
3. Check the size line: how much of the disc the files take, measured against the free space of the blank disc in the drive, or against the smallest disc they fit on when no blank disc is inserted. Problems (for example two items with the same name) are listed and stop the burn; warnings (for example UDF only) are listed too.
4. Put a blank disc in the drive, pick it under **Disc writer** (**⟳** looks for writers again after you insert a disc) and click **Burn**. **Burn** stays unavailable until a writer with a blank disc is chosen and the files fit.
5. Or click **Save ISO…** to save the same disc as an ISO image file you can burn later or open in Windows.

![Empty Burn to disc dialog: Disc label field, Add files… and Add folder… buttons, the hint "Add files or folders. Each one goes to the top level of the disc under its own name." and "No disc writer found"](images/burn-data-disc-empty.png)

Burning is not available while a protected project is open, because the files on the disc or in the ISO image are not encrypted.

## What gets burned

- Each file or folder you choose lands at the top of the disc under its own name; folders keep everything inside them, including empty folders.
- Shortcut links are skipped (the file they point to is not copied).
- Two chosen items with the same name are refused: rename one or choose only one.
- Files are read straight from where they are: nothing is copied to a temporary folder first. A file that changes size after you chose it stops the burn before writing (choose the files again).

## Disc format

| Situation | Format on the disc | Reads on |
| --- | --- | --- |
| Usual case | ISO 9660 + Joliet + UDF | Every computer and most players |
| A file of 4 GB or more, a name longer than 64 characters, or folders more than 8 levels deep | UDF only (you are told why) | Current Windows, macOS and Linux; very old players and computers may not read it |

The **disc label** is up to 16 letters, digits, spaces, `_` or `-`; other characters become `_` (you are told). With no label the disc is called `MONTAGE`.

## Size

Mirage adds up the files plus room for the disc's file system and tells you the smallest disc they fit on:

| Disc | Holds about |
| --- | --- |
| CD-R | 700 MB |
| DVD±R | 4.7 GB |
| DVD±R dual layer | 8.5 GB |
| BD-R | 25 GB |
| BD-R dual layer | 50 GB |

The estimate leaves a little spare room, so a selection that only just fits may be reported as too large. Before writing, the burner also checks the free space of the disc in the drive.

## Burning

- Only **blank** discs are written. Mirage never erases a disc and never adds to a disc that already holds data; such a disc is refused.
- The disc is closed after writing, so it reads in every drive (nothing can be added later).
- Progress shows how much of the file data has been written. Cancel works only while the disc is being prepared; once writing starts it can't be stopped without ruining the disc.
- The drive ejects the disc when it is finished.
- The same plan can be saved as an **ISO image** file instead of burning (an existing file is never overwritten).

## Limits

- Windows only; the burner uses Windows' own disc writing service.
- Burning to a real disc has not been tested on this release's build machine (it has no optical drive); the ISO image is built with the same Windows service in tests and its contents read back.
- No multi-session discs, no erasing rewritable discs, no verification read-back of a burned disc yet.

Related: [Burn an audio CD](../music/burn-audio-cd.md), [Restore from a backup](restore-from-backup.md).
