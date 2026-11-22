# Freeze, reverse and boomerang

Three Speed-group tools that change how a video clip plays without rewriting the original file. Preview and export share the same remapping. None of these is optical flow or multicam.

<!-- Image slot: harness shots arrive with TL-freeze-reverse-harness (Mirage/Light Speed group with Reverse / Boomerang / Freeze). Until then, follow the labels below. -->

## Reverse
1. Select one or more video clips.
2. In the Inspector **Speed** group, tick **Reverse**.
3. The used part of the video plays backwards (up to 20 s of source). Reversed clips are silent.

Untick Reverse to restore forward play. Mutually exclusive with freeze and boomerang for the same clip.

## Boomerang (forward and back)
1. Select video clip(s).
2. Set **Boomerang leg** (seconds of source per forward or back leg; 0.1–20 s).
3. Tick **Boomerang (forward and back)**.

The picture plays forward then back over and over for the clip's whole timeline length. The original video and in-point stay untouched; turn the toggle off to restore plain play. Boomerang clips are silent. Photos, freeze frames, reversed clips, ramped clips, or a leg longer than the available video are skipped (the note under the group says how many).

## Freeze frame at playhead
1. Put the playhead on a video clip.
2. Set **Freeze for** (seconds).
3. Press **Freeze frame at playhead**.

The clip is split at the playhead and a still of that frame is inserted for the time given. Freeze frames are silent. Put the playhead on a video clip first if the button refuses.

## Shared limits
- Sound follows constant speed with pitch kept when you use the normal speed presets; reversed, freeze and boomerang clips stay silent.
- [Speed curves](speed-ramps.md) replace constant speed while set; clear a ramp before reverse/boomerang if the clip refuses.
- [Slow-motion conform](slow-motion-conform.md) cannot run on reversed or freeze clips until you clear those.
- No optical flow, no frame-interpolated slow motion, no multicam.

## Interface levels
Available in Video and Music Video when a montage is open. Quick / Standard / Pro do not hide the Speed group.

## Evidence
Units: `test/speed.test.ts`, `test/boomerang.test.ts`, related edit/speed fixtures. In-app harness shots for this page are not in the help tree yet (`TL-freeze-reverse-harness`); the UI labels above match the Clip Inspector Speed group (`boomerang-toggle`, Freeze for / Freeze frame at playhead, Reverse).
