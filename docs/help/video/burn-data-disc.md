# Burn files to a data disc

Put finished exports, a project folder or any other files on a blank CD, DVD or Blu-ray disc that opens on any computer.

> **Not in the menus yet.** This release has the disc burner itself (planning, ISO image, burning); the **Burn to disc** dialog that lets you pick files and a drive comes in a later update. This page describes how it behaves.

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
