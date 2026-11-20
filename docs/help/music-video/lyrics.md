# Lyrics

Time lyric lines to the song on the Music Video clock for lyric videos and picture cuts. Each event is a start time (seconds), optional end, and the line text. Edits are one undo step each (add, edit, remove, import, word split). Events save with the project as optional `arrangement.lyrics` (older builds open the file but refuse to save over it when lyrics are present).

## Use it
1. In **Music Video Studio**, open **Edit › Timeline › Lyrics timing…**, or press **Ctrl K** and choose **Lyrics timing…**.
2. Add a line at the playhead, or paste an **LRC** file (Replace all or Append). Give a line an end time (edit via project ops / import ranges) so word split can run.
3. Edit text or remove a line; **Undo** restores the previous list for that step.
4. **Word timing (CM-5):** on a line that has an end after its start, choose **Split even** (equal spans) or **Split syllable** (vowel-group weights). Optional **Snap to beats** uses timeline marker times in the line range. **Clear words** removes word timings without deleting the line. This is user-initiated only — not audio alignment.
5. Save the project — lyric events travel with the arrangement. Projects with word timings stamp `requires: lyric-words` so older builds that would drop words cannot save over the file.

**Analysis assist** is labelled **unfinished**. Soft-opt chord/tempo-driven align waits for patent clearance (R14-analysis-NF6). Manual timing, LRC import and user word split are not blocked.

**On-video karaoke highlight** (per-word caption styles) is not in this build — word timings are stored for later caption render work.

## Shortcuts
| Action | Where |
|---|---|
| Lyrics timing… | Edit › Timeline › Lyrics timing… |
| Lyrics timing… | Ctrl K → “Lyrics timing” (`timeline.lyrics`) |

## Limits and troubleshooting
- Available in Music Video Studio only (not Video-only or Music-only).
- Auto-align from beat/chord analysis is not offered while Analysis assist is unfinished.
- Word split needs a line end after its start; add an end (or import LRC ranges) first.
- Snap to beats needs timeline markers in range; it never reads the audio waveform.
- LRC metadata tags (`[ti:…]`, `[ar:…]`, …) are skipped; only timed lines import.
- Protected projects: treat exported lyric lists like other plain text exports — they are not encrypted.
- Document Studio text tools are not a substitute for Music Video lyric timing.

## Interface levels
Primary: add at playhead, edit text, remove, LRC import, split even/syllable, clear words. Advanced / analysis assist stays dark until cleared.

## Evidence
Shared model + unit tests (`test/lyrics.test.ts`). Panel mounted via `LyricsHost` while Music Studio is on; command needs Music Video (REACH-04 / R13-CM-5). Harness: `planning/app/checks/reach-04-lyrics.mjs`.

![Lyrics timing panel](images/lyrics-timing-mirage-1366x768.png)
