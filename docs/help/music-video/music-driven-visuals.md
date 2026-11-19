# Music-driven visuals

A modulator of the song (an LFO, a step sequence, an envelope or a MIDI source) can move the whole Music Video picture, or one timeline lane (Main, B-roll, ...), in time with the music: opacity, size, position, rotation, brightness, contrast, saturation and blur. The Preview and the exported video follow the same values frame by frame.

This is a **Labs** feature. Turn on **Preferences › Labs › Modulate picture** first.

## Use it
1. Open a Music Video project that has a song, and open **Modulation…** in the song mix (or press **Ctrl+K** and type "modulate picture": the dialog opens with the first card's picture picker selected).
2. Add a modulator (**Type**, then **Add modulator**) or use one you already have. Set its speed or steps as usual.
3. In the modulator's card, the **Modulate picture** group sits below the sound parameters. Its last line reads **Add** [setting] **to** [target]. In **to**, keep **Picture** (the whole picture) or choose a timeline lane by its timeline name, for example **Main**. Then choose a setting in the **Add** list, for example **Opacity**. A row **Picture · Opacity** (or **Main · Opacity**) appears. The **to** choice only decides where the next setting goes; rows already in the list keep their own target.
4. Set **Depth** (how far the setting moves at the modulator's full swing; negative moves it the other way) and **Response** (Linear, Exponential or Logarithmic).
5. Play the Preview: the picture moves with the music. Export the video: the file shows the same movement.

**Remove** on a row stops that setting moving. Every change is one undo step (**Ctrl+Z**); dragging Depth is one step.

![Modulate picture in a step sequence card](images/music-driven-visuals-mirage-1366x768.png)

![Modulate picture in Ctrl K search](images/music-driven-visuals-ctrlk-mirage-1366x768.png)

A step sequence fading the **Main** lane (top left): on the first steps it is shown, on the next ones it fades to the scene colour while the other lanes stay as they are.

![Preview: the Main lane shown](images/music-driven-visuals-lane-a.png) ![Preview: the Main lane faded](images/music-driven-visuals-lane-b.png)

| Setting | Range | With no movement |
|---|---|---|
| Opacity | fully hidden (black) to fully shown | fully shown |
| Size | 0.1× to 4× | 1× |
| Position left/right, up/down | one picture width/height either way | centred |
| Rotation | −180° to 180° | 0° |
| Brightness | −1 to +1 | 0 |
| Contrast, Saturation | 0 to 2× | 1× |
| Blur | 0 to 50 pixels | none |

## Shortcuts
No key of its own. **Modulate picture…** is in Ctrl+K search in the Music Video studio while the Labs option is on.

## Limits and troubleshooting
- **Picture or lane.** **Picture** moves the finished picture, after overlays and titles. A lane moves that lane's picture inside its own cell, in every scene, before overlays and titles are laid over it; a lane setting and a Picture setting add up. Position on a lane is a fraction of the lane's cell, and the lane moves inside its cell (it does not spill over other lanes).
- What shows around a moved or faded lane is the scene colour. A lane's own background, border and rounded corners stay in place while its picture moves.
- When a clip has its own picture keyframes and its lane is also modulated, the Preview adds the two (position adds, size and opacity multiply, rotation adds). The export moves the already keyed cell, so the two can differ slightly when the clip's own keyframes also move it sideways.
- A setting saved on any other layer (not the picture, not a timeline lane) is kept in the project but not drawn; its row says so.
- In HDR exports the scene colour shown around a moved or faded lane is not converted to the HDR signal: black is exact, other colours can look different from the Preview.
- **Audio followers cannot move the picture yet.** Their card shows a notice instead of the picker. Use an LFO, step sequence, envelope or MIDI source.

![An audio follower's card: notice under Modulate picture](images/music-driven-visuals-follower-mirage-1366x768.png)
- A row whose modulator is **switched off** or **removed** shows why it does not move. With an **empty song** there is nothing to follow.
- Past the end of the song the last value holds, as it does for the sound.
- Moving the picture shows black where it no longer covers the frame.
- The Preview draws colour with the window's own filters; the export uses FFmpeg's. Brightness can look slightly different between them; the values are the same.
- Blur changes in small steps (a tenth of a pixel), not continuously.
- Only the edited timeline follows the song. Generated versions (batches) are not moved.

## Interface levels
Quick, Standard and Pro show the same Modulation dialog.

## Evidence
Harness `planning/app/checks/r14-modulation-video.mjs` (Labs off/on, notices, adding a setting, the "Add [setting] to [target]" line and adding to a lane, the Preview fading a lane between two frames against a project without the lane setting, Ctrl K landing on the picker, Tab order, switched-off/audio follower/empty states; 7 themes at 100 % and 150 %, 1366×768 and 1440×900). Preview and export values: `test/modulationVideoParity.test.ts` (whole picture: every frame, past the song end, and a real FFmpeg render) and `test/modulationVideoLanes.test.ts` (lanes: every frame of two scenes, the scene graph and cache key, the Preview combine rule, and a real FFmpeg render of a lane in the second scene).

![Light theme](images/music-driven-visuals-light-1366x768.png)
