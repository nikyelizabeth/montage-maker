# Music-driven visuals

A modulator of the song (an LFO, a step sequence, an envelope or a MIDI source) can move the whole Music Video picture in time with the music: opacity, size, position, rotation, brightness, contrast, saturation and blur. The Preview and the exported video follow the same values frame by frame.

This is a **Labs** feature. Turn on **Preferences › Labs › Modulate picture** first.

## Use it
1. Open a Music Video project that has a song, and open **Modulation…** in the song mix (or press **Ctrl+K** and type "modulate picture": the dialog opens with the first card's picture picker selected).
2. Add a modulator (**Type**, then **Add modulator**) or use one you already have. Set its speed or steps as usual.
3. In the modulator's card, the **Modulate picture** group sits below the sound parameters. Choose a setting in its **Add** list, for example **Opacity**. A row **Picture · Opacity** appears.
4. Set **Depth** (how far the setting moves at the modulator's full swing; negative moves it the other way) and **Response** (Linear, Exponential or Logarithmic).
5. Play the Preview: the picture moves with the music. Export the video: the file shows the same movement.

**Remove** on a row stops that setting moving. Every change is one undo step (**Ctrl+Z**); dragging Depth is one step.

![Modulate picture in a step sequence card](images/music-driven-visuals-mirage-1366x768.png)

![Modulate picture in Ctrl K search](images/music-driven-visuals-ctrlk-mirage-1366x768.png)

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
- **Whole picture only.** The movement applies to the finished picture, after overlays and titles. A setting on a single video layer (named as in the timeline, for example **Main · Size**) is kept in the project but not drawn yet; its row says so.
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
Harness `planning/app/checks/r14-modulation-video.mjs` (Labs off/on, notices, adding a setting, Ctrl K landing on the picker, Tab order, switched-off/audio follower/empty states; 7 themes at 100 % and 150 %, 1366×768 and 1440×900). Preview and export values: `test/modulationVideoParity.test.ts` (every frame, past the song end, and a real FFmpeg render).

![Light theme](images/music-driven-visuals-light-1366x768.png)
