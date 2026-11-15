# J and L cuts (split edits)

Let a clip's **sound** start before its picture (a **J cut**) or keep playing after its picture has ended (an **L cut**). The picture, the clip's length and the clips around it do not move; only the sound does.

![Sound offset in the Inspector (Mirage)](images/ce-jl-cuts-mirage-1366x768.png)

## Use it
1. Select a video clip that has sound.
2. Press **Shift+J** to start its sound 1 second early, or **Shift+L** to let it play on for 1 second. Press the same key again to take it away. Both keys, **Edit › Trim › J cut / L cut** and Ctrl K do the same thing.
3. For an exact value, open the Inspector (Advanced level), then the **Sound offset (J/L cut)** group. Type the seconds in **Early (J)** and **Plays on (L)**. **Line up with picture** removes both.
4. **Edit › Trim › Clear J/L cut** (or Ctrl K) lines the sound of the selected clips up with their picture again.

Each key press or typed value is one undo step.

## What you hear
- The preview and the export mix the same sound: the extra seconds come from the part of the source video just before or after the clip, and are mixed with the neighbouring clip's sound like any overlap.
- The clip's volume, EQ, speed and fades still apply. A fade-in belongs to the start of the sound (so a J cut fades in earlier), and a fade-out to its end.
- An offset is always in output seconds. On a fast or slow clip the same offset reads more or less of the source.

## Limits
- The sound can only reach as far as the source video goes. If the clip starts 0.4 s into its source, the J cut stops at 0.4 s; the Inspector field shows the limit.
- The sound cannot start before the start of the montage, or run past its end.
- If another edit moves the sound's edge past what is available (for example you trim the clip's start), the sound is shortened to fit; nothing is lost from the project and the picture is untouched.
- Muted, reversed and freeze-frame clips are silent, so they cannot have a J or L cut. A clip without sound shows the reason instead of the fields.
- Panel offsets and scene ends cut the clip's sound where the clip is cut.

## Older versions
A project that uses J or L cuts is marked so that an older Montage Mirage opens it but does not save over it (it would lose the offsets). Projects that never use them are unchanged.

## Interface levels
Available in Video and Music Video when a montage is open. Quick / Standard / Pro do not hide the keys; the Inspector group is in the Advanced Inspector.

## Not yet
Dragging the sound's edge directly on the timeline clip is planned; today the keys and the Inspector set the offsets.

## Evidence
`test/jl.test.ts` (9 tests: no offsets = identical events, J, L, handle limits, silent clips, requires, speed, ops) and the in-app check `planning/app/checks/CE-jl-cuts.mjs` (Shift+J, undo, Shift+L, Inspector values, both keys again; Mirage and Light at 100%, Mirage at 150%): images `ce-jl-cuts-*` in `images/`.
