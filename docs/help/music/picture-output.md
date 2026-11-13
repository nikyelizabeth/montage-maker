# Picture output

**Picture output** shows a full-screen picture on a chosen display, locked to the **music transport clock** (the audio engine is the master). It is for scoring and monitoring on a TV or projector. It is not the Library source Player, and it is not a panel monitor peek.

Available in **Music Studio** and **Music Video Studio** only. A video-only project never starts the audio engine for this.

## Open and stop

1. Choose **Window › Output picture…** (or Command Search: *Output picture*).
2. Pick the display, choose overlays and A/V offset if you need them, then **Open full screen**.
3. Play, stop, scrub or loop the music transport — the picture follows the same sample position.
4. **Window › Stop picture output**, or press Escape on the picture display, closes it.

![Output picture dialog — pick a display and open full screen](images/picture-output.png)

The picture window closes automatically when you lock the app, so protected media never stays on a second screen.

## Overlays

Optional burn-in and guides on the picture display:

- **Timecode** — SMPTE at the project picture rate (drop-frame labels for 29.97 / 59.94 when selected).
- **Bars : beats : ticks** — from the project tempo map.
- **Feet + frames** — 35mm 4-perf only (16 frames per foot). Other gauges (16mm, 35mm 3-perf, 65mm) are not supported yet.
- **Action / title safe** — 90% and 80% framed guides.
- **Marker streamers and punches** — count-down streamers and a punch on existing music markers (hit-point scoring depth comes later).

![Picture output with timecode, bars-beats, feet+frames and safe areas](images/picture-output-overlays.png)

## A/V offset and calibration

Offset is stored **per profile** (milliseconds and frames, linked). Positive offset means the picture is late relative to sound, so Mirage shows an earlier frame.

**Window › Calibrate picture output** (with picture output open) schedules a one-frame white flash and a short beep one second ahead. Use that to measure end-to-end latency on a display (camera or photodiode vs loopback), then enter the measured milliseconds or use **Apply last measurement** after a recorded result for that display.

Supported picture rates: 23.976, 24, 25, 29.97, 30, 50, 59.94 and 60.

If the chosen display is unplugged, picture output leaves full screen and asks you to pick again — it does not jump silently to the primary display.

## Timecode chase

When **Timecode sync** is set to follow LTC or MTC and the transport locks (or freewheels / re-locks), picture output uses the **same chased transport sample** — overlays show that chased timecode. There is no separate picture chase policy. In leader mode (this computer sends LTC/MTC), picture output stays on the local music transport clock.

## Related

- [Timecode sync and machine link](timecode-sync.md) — follow or lead LTC/MTC; picture output follows the chased transport when locked.
