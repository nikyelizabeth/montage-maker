# Fit to length

Make a song shorter or longer so it ends at the length you need, for example a 3:40 song that has to end with a 2:05 video. Fit to length cuts or repeats whole musical phrases, so the beat, the chords and the level carry on across each join. It never changes the speed or the pitch.

## Use it

**In Music Studio** (an audio clip whose sound comes from your Library):

1. Right-click the clip and choose **Fit to length…** (or search **Fit to length** in Ctrl K while the clip is selected).
2. When the project has a video, the target starts on **End of the video** (the song ends where the video ends). Choose **Length** to type a length instead, for example `2:05`, `125` or `1:02:05`.
3. Press **Find variations**.

**In a Quick montage** (the video's soundtrack):

1. On the timeline, right-click the song on the soundtrack row and choose **Fit music to video…** (or search **Fit music to video** in Ctrl K). The target is the video's length.
2. Press **Find variations**.

The first time, the song is analysed (tempo, bars and chords), which takes a few seconds. Later fits reuse that result.

![The Fit to length dialog with three variations](images/fit-to-length.png)

## Variations

Up to four variations are listed, best first. Each one shows:

- what it does, for example **1 cut**, **2 cuts**, **1 repeat** or **Repeat ×3**;
- the result at the target, in one of three forms:
  - **0:40 · Ends exactly**: the edited song is 0:40 and ends within 10 ms of the target.
  - **0:32 · Fades out (song 0:40)**: the edited song (0:40) is longer than the target, so it plays for 0:32 and fades out there.
  - **0:24 · 8.0 s silence**: the edited song is 0:24, shorter than the target; it stops at its own end and 8 s of silence follow.

Pick a variation and press **Play** to hear it from 4 seconds before its first join; the button turns into **Stop** while it plays. Press **Apply** to use it. If you change the target after finding variations, a note says which length the listed variations are for; press **Find again**.

## The rules, in plain words

- Cuts and repeats happen only at the start of a 4-bar or 8-bar phrase, counted from the song's bar starts.
- A join links two phrase starts that have the same chord and nearly the same loudness (within 3 dB).
- The first phrase (intro) and the last phrase (outro) are always kept.
- Shortening uses one or two cuts. Lengthening repeats one part (as often as needed) or two parts.
- Each join is a short equal-power crossfade (half a beat, 10 to 120 ms), so there is no click.

If the bars look wrong, fix them first in **Detect tempo** (see [Detect tempo and Key & chords](detect-tempo-key-chords.md)): Fit to length uses your corrected bars.

## Keep a part

Under **Keep this part**, the strip shows the song with its bars. Above it, every fourth bar is numbered with its time (for example **5 · 0:10**). The part a join leaves out is hatched (**Left out**); a part that a repeat plays twice is striped (**Played twice**).

Mark the bars you want to keep (for example the chorus), then press **Find again**. A cut never removes a kept part.

- **Mouse**: drag across the bars. Click a kept part to remove it. **Clear** removes all kept parts.
- **Keyboard**: Tab to the strip. **Left**/**Right** move from bar to bar (**Home**/**End** go to the first or last bar), **Shift+Left**/**Shift+Right** extend the selection, and **Enter** or **Space** keeps the selected bars. On a kept bar, **Enter** or **Space** removes the kept part again, as does **Delete**. **Esc** drops an extended selection. Each bar is read out with its number, its time and whether it is kept.

![A kept part (bars 17–20) and the left-out part of the join](images/fit-to-length-kept.png)

## Move a join

Each join in the selected variation has **◀ beat** and **beat ▶**. They move that join one beat earlier or later, on the song's own beat grid. A button is disabled when the move is not possible (it would leave the song or make a part too short). Moving a join can change the length and the ending.

## Undo

**Apply** is one undo step named **Fit to length**: Ctrl+Z puts the original clip or soundtrack back. **Cancel** changes nothing.

In Music Studio the clip is replaced by its pieces on the same track, with the clip's gain and its own fade-in and fade-out kept. In a Quick montage the soundtrack is replaced by the song's pieces.

## Limits

- Music Studio: the clip must come from the Library and be a plain clip. A clip with a time stretch, an offline process or a gain envelope is refused with the reason. Remove those first.
- Quick montage: **Fit music to video…** works when the soundtrack is one song. With several songs the entry is disabled and its tooltip says why.
- The song needs at least three detected bars. A song with no clear beat gets "No bars were found".
- When no join passes the rules, only **Unchanged** is offered.
- Songs longer than 10 minutes cannot be analysed.
- Fitting writes nothing to disk. Songs in a protected Library folder follow the folder's lock: while it is locked the fit is refused.
- Older versions of Montage Mirage open a fitted montage, but play its crossfades with a straight fade instead of the equal-power one.
