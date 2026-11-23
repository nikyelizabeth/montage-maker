# Lyrics while working

Keep a Lyrics document open beside Music, Video or Music Video, see which timed line the playhead is on, and stamp the current line with the playhead time — without leaving the studio or losing the caret.

Lyrics text stays in the project like every other project note. There is no AI and no network for this feature by default. See also [Project notes](../documents/project-notes.md).

![Lyrics document in the Notes panel with timed lines and Insert current time (design board while the live harness is paused)](../documents/images/notes-help-panel.png)

## Open a Lyrics document

1. Open the Notes panel (**Notes** on the studio bar, **Tools › Notes**, or **Ctrl K › Notes**).
2. Choose **+ Lyrics** (or **Ctrl K › New Lyrics document**), or open an existing document whose name contains “lyric”.
3. Write lines in LRC form: `[mm:ss.xx]` then the lyric text, one line per cue. Example: `[00:12.00] first line of the chorus`.

## Follow the playhead

Above the editor, timed lines appear in a list. The line the playhead is on gets a pink left edge and a light tint (`aria-current`). The list scrolls itself; your caret and focus stay in the editor while you type.

- **Music Studio** follows the music transport.
- **Video** and **Music Video** follow the preview clock.

A **follows playhead** tag sits next to the Lyrics badge.

## Insert current time

1. Put the caret on the line you want to time.
2. Click **Insert current time** in the footer at the bottom of the Notes panel (always visible while a Lyrics document is open on the Document tab), or run **Ctrl K › Lyrics: Insert current time**.
3. The line’s leading stamp is set (or replaced) to the playhead time, rounded down to hundredths of a second, so that line is current at once. This is its own undo step (**Insert current time**); undo removes only the stamp and keeps prior typing.

Times cap at `59:59.99` (the shared lyric cue parser).

## Limits

- **Sync to arrangement** is shown disabled with the reason that it is not built in the Notes panel yet. Do not expect section ↔ arrangement links from this panel.
- Section headings such as “VERSE 1 · LINKED TO ARRANGEMENT” are not drawn as linked blocks yet; they remain ordinary text in the editor.
- Plain **Notes** documents (name without “lyric”) do not show the follow list or Insert current time.
- This is not the Music Video lyrics overlay / burn-in tool and has no syllable timing.

## Shortcuts

| Action | Where |
| --- | --- |
| Notes panel | Studio bar, **Tools › Notes**, **Ctrl K › Notes** |
| New Lyrics document | **+ Lyrics** or **Ctrl K** |
| Lyrics: Insert current time | Panel footer or **Ctrl K** |

No dedicated letter shortcut in the default preset.

## Privacy and safety

Lyrics are project text documents: saved, autosaved and recovered with the project; encrypted when the project is protected. No AI summarisation or network upload runs for lyrics follow or Insert current time.

## Evidence

NOTES-lyrics-follow and FIX-NOTES-lyrics-follow-review (2026-11-23). Live app harness paused: the image is the ProjectNotes design board via `npm run help:shot`. Re-shoot with 8+ timed lines at 1366×768 (every theme) when the harness returns.
