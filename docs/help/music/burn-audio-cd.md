# Burn an audio CD

Put an album on a CD-R that plays in any CD player. Open **File › Export › Audio CD…** in the Music or Music Video studio.

![Audio CD dialog with three tracks: album "Night Drive", track 2 after a 1-second gap, track 3 crossfading in over 0.5 s, an ISRC on track 1, and the note "Image written and checked: Album.bin, Album.cue, Album.pq.txt, Album.md5"](images/burn-audio-cd-written.png)

## 1. Add the tracks

1. Render each song with **File › Export › Mix as audio file…** as **WAV, 16-bit, 44.1 kHz** with dither on (see [Mix as audio file](export-wav.md)).
2. Click **Add tracks…** and choose the WAV files. Each file becomes one track; its name and length show under the title.
3. Set the **album title**, **performer** and, if you have one, the **UPC / EAN** barcode number.
4. Per track: the **title**, the **gap** before it (track 1: the **pregap**, at least 2 s), or a **crossfade** into it from the previous track, and the **ISRC** (12 characters, dashes allowed: `GB-ABC-26-00001`). A crossfade replaces the gap.
5. Use **↑ ↓** to change the order and **×** to remove a track.

The badge beside **Tracks** shows the count and the total running time (`mm:ss:ff`, 75 frames per second).

## 2. Check

The dialog checks the album against the CD standard while you edit. Errors must be fixed before you can write the image; warnings are only shown. The full list of checks is on [CD master](cd-master.md#red-book-checks).

![Audio CD dialog with four tracks; track 3 is a 48 kHz file and the notice reads "Error: Track 3 must be 44.1 kHz, 16-bit stereo. Render it at 16-bit with dither first." Write image is unavailable](images/burn-audio-cd-error.png)

## 3. Write the image

Click **Write image…** and choose a folder. Mirage writes `Album.bin`, `Album.cue`, `Album.pq.txt` and `Album.md5` (the **File name** box sets the name), then opens the image again and checks it. This image is also what you send to a pressing plant.

To burn an image you wrote earlier, click **Open image…** and choose its `.cue` file. It is checked (including the MD5 list) before it can be burned.

## 4. Burn

1. Put a **blank CD-R** in the drive.
2. Choose the drive under **CD writer** (⟳ looks again after you insert a disc). Each drive shows whether it holds a blank disc.
3. Click **Burn CD**. The disc is written in one pass (disc-at-once), so tracks without a gap play seamlessly. The bar shows how much of the audio has been written. **Cancel** works only while the disc is being prepared; once writing starts it can't be stopped without ruining the disc.
4. The drive ejects the disc when it is finished.

Mirage only writes blank discs. It never erases a disc: a disc that already holds data is refused.

## What the disc holds

| On the disc | Notes |
| --- | --- |
| Tracks in your order, gapless where you set no gap | Track marks are exactly where the image has them |
| Gaps | Burned as silence at the **end of the previous track** (the running time is the same; a player's track counter does not count down through the gap) |
| Track 1 pregap | Always 2 seconds; a longer silent pregap is shortened to 2 s |
| ISRC codes and the UPC/EAN | Written into the disc's subcode |
| Titles and names (CD-Text) | **Not written** to the disc (they stay in the CUE sheet) |
| Audio hidden before track 1 | Can't be burned this way: the dialog refuses the image (burn its BIN/CUE with another disc-at-once program) |

## Limits

- Windows only; the burner uses Windows' own CD writing service.
- Burning to a real disc has not been tested on this release's build machine (it has no optical drive); the image the burner builds is checked against the plan in tests.
- No CD-Text, no INDEX 00 marks on the disc, no hidden track (see the table).
- The dialog does not edit songwriters, per-track performers or a hidden track yet.
- Not available while a protected project is open: the image and the disc are not encrypted.

Related: [CD master](cd-master.md), [Mix as audio file](export-wav.md).
