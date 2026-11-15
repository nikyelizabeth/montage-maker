# Lyrics

Time lyric lines to the song on the Music Video clock for lyric videos and picture cuts. Each event is a start time (seconds), optional end, and the line text. Edits are one undo step each (add, edit, remove, import). Events save with the project as optional `arrangement.lyrics` (older builds open the file but refuse to save over it when lyrics are present).

## Use it
1. In **Music Video Studio**, open **Edit › Timeline › Lyrics timing…**, or press **Ctrl K** and choose **Lyrics timing…**.
2. Add a line at the playhead, or paste an **LRC** file (Replace all or Append).
3. Edit text or remove a line; **Undo** restores the previous list for that step.
4. Save the project — lyric events travel with the arrangement.

**Analysis assist** is labelled **unfinished**. Soft-opt chord/tempo-driven align waits for patent clearance (R14-analysis-NF6). Manual timing and LRC import are not blocked.

## Shortcuts
| Action | Where |
|---|---|
| Lyrics timing… | Edit › Timeline › Lyrics timing… |
| Lyrics timing… | Ctrl K → “Lyrics timing” (`timeline.lyrics`) |

## Limits and troubleshooting
- Available in Music Video Studio only (not Video-only or Music-only).
- Auto-align from beat/chord analysis is not offered while Analysis assist is unfinished.
- LRC metadata tags (`[ti:…]`, `[ar:…]`, …) are skipped; only timed lines import.
- Protected projects: treat exported lyric lists like other plain text exports — they are not encrypted.
- Document Studio text tools are not a substitute for Music Video lyric timing.

## Interface levels
Primary: add at playhead, edit text, remove, LRC import. Advanced / analysis assist stays dark until cleared.

## Evidence
Shared model + unit tests (`test/lyrics.test.ts`). Panel mounted via `LyricsHost` while Music Studio is on; command needs Music Video (REACH-04). Harness: `planning/app/checks/reach-04-lyrics.mjs`.

![Lyrics timing panel](images/lyrics-timing-mirage-1366x768.png)
