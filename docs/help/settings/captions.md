# Automatic captions

Montage Mirage can turn speech in Library media into a timed transcript using a **local** speech engine. Nothing is sent to a network service.

## Turn it on (Preferences → Advanced → Captions)

1. Open **Preferences** → **Advanced** → **Captions**.
2. Choose **Download captions engine…**.
3. Confirm the size and MIT licence, then **Download**. The download is a cancellable job with a pinned SHA-256 check (same model manager as Local models).
4. When both the whisper.cpp program and the speech model are installed, Library analysis can attach a transcript to ordinary (non-protected) items that have speech.

You can **Cancel** while a download runs. **Remove engine** deletes the packs from this PC for every profile.

## Captions as text (engine side, no button yet)

A finished transcript becomes one editable subtitle text over the whole picture through the `text.addCaptions` operation (one undo step, visible to the assistant). Long lines split on word boundaries; times keep millisecond precision. The text remembers which analysis it came from and is marked out of date, never rewritten, if that analysis changes. Corrections you type stay. SRT/VTT writers exist in `src/shared/montage/captions.ts`; the on-screen buttons for adding and exporting captions are still to come.

## What stays private

- Speech never leaves this PC.
- Items in a **protected** Library area are not handed to the speech engine as plain files in this version (they stay encrypted). A sealed path for protected captions is planned separately.
- Locking the profile or switching to a Private window cancels downloads and any in-flight transcription.

## Related

- [Local models](local-models.md) — shared download catalogue
- [Library search](../library/search-everything.md) — speech filter when a transcript exists
