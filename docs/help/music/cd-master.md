# CD master: album order, Red Book checks and a CUE image

Open it with **File › Export › Audio CD…** in the Music or Music Video studio. The same dialog burns the image to a blank CD-R: see [Burn an audio CD](burn-audio-cd.md).

A CD master is your album as one continuous programme, ready for a pressing plant or a CD burner: the tracks in order, the gaps or crossfades between them, the track marks, and the codes printed into the disc.

## What goes in

- **One rendered file per track**, 44.1 kHz, 16-bit, stereo. Render each song with **File › Export › Mix as audio file…** at WAV 16-bit with dither on (see [Mix as audio file](export-wav.md)). Files at other rates or depths are refused, not converted.
- **Album details:** title, performer, songwriter and the UPC or EAN barcode number (12 or 13 digits; the check digit is checked).
- **Per track:** title, performer, songwriter, ISRC (12 characters, like `GB-ABC-26-00001`), the gap before it, or a crossfade into it.
- **Hidden track (optional):** audio placed before track 1 starts. A CD player only reaches it by rewinding from the start of track 1.

## How the album is laid out

- Times on a CD count in **frames**: 75 per second (`mm:ss:ff`). Every track mark lands exactly on a frame.
- Track 1 starts after a **2-second pregap** (longer if a hidden track needs the room).
- **Gap:** silence before a track, up to 10 seconds. The player's counter runs through the gap and the track starts after it.
- **Crossfade:** the track starts while the previous one fades out, up to 10 seconds. A crossfade replaces the gap. The track mark is placed at the start of the fade, rounded to the frame before it, so the fade may be up to 1/75 s longer than asked. Only two tracks ever overlap, and a fade is never longer than the incoming track.
- Between tracks without a crossfade, the end of each track is padded with under 1/75 s of silence so the next track starts on a frame.

## Red Book checks

Before anything is written, Mirage checks the album. Errors stop the export; warnings don't.

| Check | Level |
| --- | --- |
| 1 to 99 tracks | Error |
| Each track at least 4 seconds (track mark to the next track's first mark) | Error |
| Whole album no longer than 79:57:74 | Error |
| Album longer than 74 minutes (needs an 80-minute disc; some players miss the end) | Warning |
| Source files 44.1 kHz, 16-bit, stereo | Error |
| ISRC 12 characters; UPC/EAN 12 or 13 digits with a valid check digit | Error |
| The same ISRC on two tracks | Warning |
| CD-Text (titles, names) at most 80 characters | Error |
| CD-Text characters outside plain Western letters (they become "?") | Warning |
| A track has both a gap and a crossfade (the gap is ignored) | Warning |

## What comes out

Four files in the folder you choose:

| File | Holds |
| --- | --- |
| `Album.bin` | The whole programme as raw CD audio (16-bit stereo, little-endian), whole CD sectors |
| `Album.cue` | The CUE sheet: track marks (INDEX 00 for a gap, INDEX 01 for the track), titles, performers, ISRCs and the barcode (CATALOG) |
| `Album.pq.txt` | The PQ sheet: one row per mark with start time, length, ISRC and title, plus the total and lead-out |
| `Album.md5` | MD5 checksums of the BIN and CUE, in the common `md5sum` format |

Most burning programs and many plants accept BIN + CUE. The BIN is written to a temporary `.part` file and only renamed when complete, so a stopped export never leaves a half image under the real name.

**Check an image:** Mirage can re-open a CUE sheet and check that its BIN sits beside it, is whole sectors, has its marks in order with every track at least 4 seconds, and matches the MD5 list.

## Limits

- **No DDP image yet.** Many plants prefer a DDP 2.0 image. Writing DDP waits for a licence decision about its specification; until then use BIN + CUE + PQ sheet.
- No CD-Text binary file (CD-Text travels in the CUE sheet).
- The dialog sets the album title, performer and barcode, and per track the title, gap, crossfade and ISRC. Songwriters, per-track performers and a hidden track are not in the dialog yet.
- Tested on Windows (unit and file tests). macOS and Linux are not verified yet.

Related: [Mix as audio file](export-wav.md), [Stems by role](dme-stems.md).
