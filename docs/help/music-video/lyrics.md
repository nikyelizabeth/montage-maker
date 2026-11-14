# Lyrics

Time lyric lines to the song on the Music Video / Combined clock for lyric videos and picture cuts. Each event is a start time (seconds), optional end, and the line text. Edits are one undo step each (add, edit, remove, import).

## Use it
1. Open the Lyrics timing list when it is available on the Music Video timeline (panel ships with this release’s shared model; timeline mount may follow integration).
2. Add a line at the playhead, or paste an **LRC** file (Replace all or Append).
3. Edit text or remove a line; Undo restores the previous list for that step.
4. Save the project — lyric events travel with the project once persistence is wired.

**Analysis assist** is labelled **unfinished**. Soft-opt chord/tempo-driven align waits for patent clearance (R14-analysis-NF6). Manual timing and LRC import are not blocked.

## Shortcuts
None registered yet for the lyrics panel.

## Limits and troubleshooting
- Auto-align from beat/chord analysis is not offered while Analysis assist is unfinished.
- LRC metadata tags (`[ti:…]`, `[ar:…]`, …) are skipped; only timed lines import.
- Protected projects: treat exported lyric lists like other plain text exports — they are not encrypted.
- Document Studio text tools are not a substitute for Music Video lyric timing.

## Interface levels
Primary: add at playhead, edit text, remove, LRC import. Advanced / analysis assist stays dark until cleared.

## Evidence
Shared model + unit tests (`test/lyrics.test.ts`, R14-lyrics). Panel component present (`lyricsPanel`); Combined timeline mount and harness screenshots follow persistence wiring. No app screenshot yet — coverage stays partial until the panel is reachable in a harness shot.
