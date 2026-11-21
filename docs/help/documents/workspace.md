# Documents workspace

Keep plain text and Markdown notes with the open project. Documents are saved, autosaved and recovered with the project file. When the project is protected, document text stays encrypted with it. They are never exported into the video.

![Documents empty state](images/doc-workspace-empty.png)

## Open Documents

1. Unlock a profile and open a project.
2. Choose **View › Documents**, or open the page pill on the left of the studio bar and choose **Documents**, or press **Ctrl K** and run **Documents**.

## Create and edit

1. Choose **New text** or **New Markdown** (also in Command Search).
2. Type in the editor. Find and Replace all are on the toolbar above the text.
3. Rename from the Name field; Delete removes the document (Undo brings it back).

![Editing a text document](images/doc-workspace-edited.png)

## Crash recovery

If the app closes while a draft was newer than the last saved body, Documents offers **Recover** or **Discard** for that draft when you return.

![Recovery offer](images/doc-workspace-recover-offer.png)

![After recover](images/doc-workspace-recovered.png)

## Outline, timecode links and speaking time

Open a text, Markdown or script document. Below the editor:

1. **Outline** lists Markdown headings (or script scene headings). Choose a row to jump the caret there. Toggle with **Outline** or Ctrl K › **Toggle document outline**.
2. Write a timecode link as `[[tc:00:01.000|label]]` (optional `@live`, `@pinned=3`, or `@frozen`). **Jump** seeks the playhead on the open project’s timeline when the link is valid; **Insert timecode** drops a link at the current playhead. Ctrl K: **Jump to document timecode link** / **Insert document timecode link**.
3. **Speaking time (estimate)** is a word-count estimate at the WPM you set — not AI or voice analysis.
4. **Lyric cues** (optional): lines like `[00:12.00] lyric text` edit as a line list. This is not the Music Video lyrics panel and has no syllable timing.

![Outline, timecode jump and speaking-time estimate](images/doc-timing-outline.png)

## Notes

- Attachments are stored as sealed references only; protected projects never keep attachment bytes as plaintext beside the document.
- Script, mind maps and math: see [Script, mind maps and math](script-mind-math.md).
- PDF and deeper backlink tools arrive in later Documents tasks.
- Project **Notes** in the Video inspector remain available; Documents can adopt the same text without a second store.
