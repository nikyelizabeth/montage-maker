# Document sections and chord links

Link song structure notes in Documents to the Music arrangement with section and chord tokens. Tokens reuse the existing diatonic chord pads and scale lock — there is no second chord engine, and the real-time audio thread never waits on Documents.

![Documents chord track with section and chord tokens](images/doc-chord.png)

## Use it

1. Open **View › Documents** and a text or Markdown note (often lyrics or form notes).
2. Below the editor, open **Chord track** (or Ctrl K › **Toggle document chord track**).
3. Set a section name (for example Verse) and choose **Insert section**, or set a chord degree/name (I–VII, or a pad name like Am) and choose **Insert chord**. Tokens use the current playhead time.
4. You can also type tokens by hand:
   - `[[sec:00:10.000|Verse]]` — section marker at that time
   - `[[chord:00:10.000|IV]]` — chord at that time (roman degrees or pad names)
5. Choose **Sync to arrangement** (Ctrl K › **Sync document chords to arrangement**) to:
   - add a Documents → music-arrangement link (SA4) when an arrangement document exists
   - create or update arrangement markers for those tokens (one undo step on the music side)

Protected projects keep the note body encrypted with the project file. Markers only update when you sync (edit path); playback never reads Documents.

## Shortcuts

- Ctrl K → **Toggle document chord track**
- Ctrl K → **Insert document section link** / **Insert document chord link**
- Ctrl K → **Sync document chords to arrangement**

## Limits

- Full arranger operations (move/copy whole sections across all tracks) stay with Music Studio when those APIs land — this cut is the document ↔ marker bridge only.
- Notation view is a later Music expansion, not Documents.
- Chord labels resolve through the project key / diatonic pads; brand-named chord libraries are not used.

## Evidence

Harness `planning/app/checks/doc-chord.mjs` (shot `doc-chord.png`).
