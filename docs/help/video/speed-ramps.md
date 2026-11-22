# Speed curves (ramps)

Change a clip's speed over time with a curve in the Clip Inspector. A ramp replaces the clip's constant speed while it is set. Preview and export use the same remapping. This is not optical-flow slow motion and not multicam.

![Speed curve draft in the Clip Inspector (Mirage)](images/tl-retime-draft-mirage-1366x768.png)

## Use it
1. Select **one** video clip on the timeline in Video or Music Video (Advanced Inspector).
2. Open the Inspector **Speed** group → **Speed curve (ramp)**.
3. Pick a preset (**Slow down**, **Speed up**, **Slow-mo dip**, **Fast-slow-fast**), or drag the handles on the graph. Arrow keys nudge the selected key; type exact time (s) and speed (×) in the fields.
4. Read the consequence line: with **Change the clip's length with the speed** on, the clip gets longer or shorter and later clips move; with it off, the clip keeps its timeline length and uses more or less of the source. Sound is off while a clip is ramped.
5. Press **Apply speed curve** (one undo step). **Remove ramp** clears it and returns to the constant speed. **Reset** drops an unapplied draft only.

A scope that already has ramped clips shows a short badge in Speed; the editor needs exactly one selected clip.

![Speed curve applied (Mirage)](images/tl-retime-applied-mirage-1366x768.png)

## Limits
- Speeds stay in the normal speed range (0.25×–4×). High-fps every-frame slow motion below 0.25× is [slow-motion conform](slow-motion-conform.md), not a ramp.
- Freeze-frame clips cannot take a ramp. Reversed clips that would need more than 20 s of source are skipped.
- There is no separate Ctrl K / menu command for ramps yet — the section is Inspector-only. Keyboard-map editing is unchanged; see [Keyboard shortcuts](../settings/keyboard-shortcuts.md).
- No optical flow, frame blending claims, or multicam angle switching here.

## Interface levels
Available in Video and Music Video when a montage is open. Quick / Standard / Pro do not hide the data; the curve editor is in the Advanced Inspector for one selected video clip.

## Evidence
Units `test/speedRamp.test.ts` + `test/speedRampMath.test.ts`. Harness `planning/app/checks/tl-retime-ui.mjs` (preset draft leaves the project; Apply changes length; one Ctrl+Z restores). Help images: `tl-retime-draft-mirage-1366x768.png`, `tl-retime-applied-mirage-1366x768.png`, `tl-retime-draft-light-1366x768.png` (copied from harness shots).
