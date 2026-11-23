# Edit by transcript

Cut a talking video by its words: select words in the transcript and remove them from the timeline. The gap closes and the cut is one undo step. The video file itself is never changed.

**Where:** Video Studio, **Advanced** mode → Properties → **Text** → **Titles & text** → **Edit by transcript**. Quick mode does not show it.

**Needs:** a video added from the **Library** that has a speech transcript (see [Automatic captions](../settings/captions.md)). A video added straight from disk, or one in a protected Library area, shows a short note instead of words.

![Edit by transcript with three words selected (Mirage theme, 1280x800)](images/ca-text-edit-selection.png)

## Select and cut words

1. Pick the **Video** if the project has more than one.
2. Click a word: the preview jumps there. The word under the playhead is shown **bold**; words matching **Find a word** are underlined.
3. Select a run of words: **Shift+click** the last one, or use **Shift+Left / Shift+Right** in the word list. Selected words are highlighted in the accent colour.
4. Cut them: press **Delete** (or Backspace) in the word list, click **Cut selection (N)**, or press **Ctrl+K** and run **Cut selected words**.
5. A note says how much shorter the montage is. **Undo** (Ctrl+Z) puts the words back.

The word list is one Tab stop: Tab moves into it, **Left / Right** move between words, Tab again moves on to the next control. While the list has focus, the arrow and Delete keys only act on the words (they do not also move the playhead or the music).

![Ctrl K finds "Cut selected words" (shortcut Delete in the word list)](images/ca-text-edit-ctrlk.png)

## Fillers and pauses

Under the words, **Fillers and pauses** lists filler words ("um", "uh", "er", …) and pauses of 0.8 s or longer. Nothing is removed until you choose:

1. Tick the items to remove (**Go to** jumps the preview to one first). **Tick all** ticks every item; **Reject all** clears the ticks.
2. Click **Cut ticked (N)**. All ticked items are cut together as one undo step.

![Fillers and pauses: one filler ticked, ready to cut](images/ca-text-edit-fillers.png)

## Good to know

- **Word times are estimated.** The transcript has times per sentence, not per word, so each word gets an even share of its sentence. A cut can be slightly early or late: check it in the preview and undo if needed.
- Only the timeline changes. The Library item, its transcript and the source file stay as they were.
- Words that are no longer on the timeline (already cut, or never added) cannot be jumped to; a note says so.
- No speaker labels: the transcript has no speaker information.

## Related

- [Automatic captions](../settings/captions.md) — how a Library item gets its transcript
- Tutorial: [Captions and cut by transcript](../tutorials/captions-and-transcript.md)
- In-app Help topic **Overlays, titles and scripts** → *Edit by transcript (Advanced)*
