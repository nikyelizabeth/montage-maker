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

## Drag the sound's edge
Select a clip (or use one that already has a J/L cut): a thin strip along the bottom of the clip shows where its sound starts and ends. Drag the strip's left or right end to move that edge; the whole drag is one undo step, the picture length does not change, and the edge stops at what the source file has left. No snapping yet. Not available in the Quick wizard Preview step (switch to Advanced to edit the timeline).

![J/L sound strip after an edge drag (Mirage)](images/ce-jl-drag-mirage-1366x768.png)

## Evidence
`test/jl.test.ts` (11 tests: no offsets = identical events, J, L, handle limits, silent clips, requires, speed, ops, drag clamps) and the in-app check `planning/app/checks/CE-jl-cuts.mjs` (Shift+J, undo, Shift+L, Inspector values, both keys again; Mirage and Light at 100%, Mirage at 150%): images `ce-jl-cuts-*` in `images/`. Edge drag: `planning/app/checks/TL-jl-drag.mjs` (real mouse, +60 px on the end edge grows `audioOut`, picture duration unchanged, one undo restores); help images `ce-jl-drag-mirage-1366x768.png` and `ce-jl-drag-light-1366x768.png`.
