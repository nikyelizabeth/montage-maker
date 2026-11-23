# Captions and cut by transcript

Add local captions to a talking clip, style them, then cut filler words from the timeline by the transcript. Speech stays on this PC. This stage needs a Library video with a transcript (see [Automatic captions](../settings/captions.md)).

## Steps

1. Open a Video project. In the **Library**, select a non-protected video that already has a speech transcript (or download the captions engine and run analysis first).
2. Choose **More ▾ → Add captions to the montage**. Open **Text** / Titles & text, select the captions, and under **Style presets → Apply** choose **Caption: bold social** (or another Built-in look). Undo restores the previous style.
3. Export a short range if you want to confirm burn-in: the preview and the exported picture use the same styled text.
4. Still in Titles & text (Advanced), expand **Edit by transcript**. Pick the Library video. Click a word to seek; **Shift+click** a run; press **Delete** or **Cut selection**.
5. Under **Fillers and pauses**, tick fillers or long pauses you want gone, then **Cut ticked**. Each cut is one undo step; the source file is never changed.
6. Save the project and reopen if you want to confirm the captions and cuts remain.

## Limits

- Protected Library speech is not transcribed in this version.
- Word times are estimated from sentence times — check the preview after a cut.
- Translation of captions is not available.
- Script-to-rough-cut from a document is not available.

## Related

- [Automatic captions](../settings/captions.md)
- [Edit by transcript](../video/edit-by-transcript.md)
