# Audio quantize

**Audio quantize** finds the hits (transients) already stored for a Library song, shows how far each hit inside the selected clip would move to a grid or groove, and applies the moves as one Undo step. It does **not** stretch the audio: slices are shortened or lengthened at their ends with short crossfades. It is separate from MIDI **Transform notes**.

**Where:** Music Studio → right-click an audio clip → **Audio quantize…**, or **Ctrl K** → **Audio quantize…** (`music.audioQuantize`). Held from automation.

No screenshot yet: the in-app harness is paused for this build.

## Use it

1. Analyse the song in the Library first (tempo / beats / onsets). See [Detect tempo, key and chords](detect-tempo-key-chords.md).
2. On the arrangement, select a plain audio clip whose sound comes from that Library item.
3. Open **Audio quantize…**.
4. Set **Grid** (for example 1/8), **Feel** (**Straight**, **MPC**, **Shuffle**, **Dotted**) and **Strength** (0–100%).
5. Read the list of hits that would move (time · milliseconds). Hits that are too close to an edge or to each other stay alone with a plain reason.
6. Press **Apply**. **Ctrl+Z** (or **Undo** in the dialog while it is open) takes the whole step back.

## Shortcuts

| Action | How |
|---|---|
| Open Audio quantize… | Clip menu or Ctrl K (`music.audioQuantize`) |
| Undo | Ctrl+Z |

## Limits and troubleshooting

- **"No hits are stored for this song yet."** Analyse the item in the Library, then open the dialog again. Audio quantize does not start a new analysis job of its own.
- **"No hits found inside this clip."** The stored onsets fall outside this clip’s window.
- **Stretched or offline-processed clips** are refused: remove stretch/processing first.
- Clips that are **not from the Library** are refused (hits come from stored Library analysis only).
- Original audio on disk is unchanged; only clip boundaries and fades change.
- Music Studio stays behind the development `musicStudio` flag.

## Related

- [Detect tempo, key and chords](detect-tempo-key-chords.md)
- [Snap to transients](snap-to-transients.md)
- [Time stretch and pitch shift](time-stretch.md)

## Evidence

Release 1.8.5 / AU-quantize. Planner unit tests pass; **harness paused** — no app screenshot copied with `help:shot` yet.
