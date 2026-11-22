# Automatic captions

Montage Mirage can turn speech in Library media into a timed transcript using a **local** speech engine. Nothing is sent to a network service.

## Turn it on (Preferences → Advanced → Captions)

1. Open **Preferences** → **Advanced** → **Captions**.
2. Choose **Download captions engine…**.
3. Confirm the size and MIT licence, then **Download**. The download is a cancellable job with a pinned SHA-256 check (same model manager as Local models).
4. When both the whisper.cpp program and the speech model are installed, Library analysis can attach a transcript to ordinary (non-protected) items that have speech.

You can **Cancel** while a download runs. **Remove engine** deletes the packs from this PC for every profile.

## Add captions to the montage

1. In the **Library**, select one video or sound that has a transcript.
2. Choose **More ▾ → Add captions to the montage**. A notice tells you when they are added (or why not, for example no transcript yet).

The transcript becomes one editable subtitle text over the whole picture (one undo step, visible to the assistant). Long lines split on word boundaries; times keep millisecond precision. Edit the wording and timing under **Text**; your corrections stay. The text remembers which analysis it came from and is never rewritten if that analysis changes.

## Export subtitles (.srt / .vtt)

Select the captions under **Text** and choose **Export .srt…** or **Export .vtt…**. Times are those shown on the montage. The captions are also drawn into the picture when you export the video, like any other text.

## What stays private

- Speech never leaves this PC.
- Items in a **protected** Library area are not handed to the speech engine as plain files in this version (they stay encrypted). A sealed path for protected captions is planned separately.
- Locking the profile or switching to a Private window cancels downloads and any in-flight transcription.

## Related

- [Local models](local-models.md) — shared download catalogue
- [Edit by transcript](../video/edit-by-transcript.md) — cut a video by selecting words in its transcript
- [Library search](../library/search-everything.md) — speech filter when a transcript exists
