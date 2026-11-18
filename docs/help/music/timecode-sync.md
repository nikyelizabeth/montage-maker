# Timecode sync and machine link

**Timecode sync** lets this computer follow another machine (a second computer, a video deck, a lighting desk, another DAW) or send LTC or MTC from this one. The leader sends its position as timecode; the follower reads it and moves its own transport there. It works for Music Studio and the Music Video studio. Sync is **Off** by default and needs the audio engine (open Music and play once); a video-only project never starts the audio engine for it.

Two kinds of timecode are supported:

- **LTC** (linear timecode): an audio signal on one channel of your audio interface. This computer can **read** it on an input channel and **send** it on an output channel.
- **MTC** (MIDI timecode): MIDI messages on a MIDI cable. This computer can **read** MTC on a MIDI input and **send** it on a MIDI output.

## Use it

1. Open **Settings > Audio & MIDI > Timecode sync** (Command Search: *Timecode sync settings*).
2. To follow: choose **Follow: LTC (audio input)** and the input channel the LTC cable arrives on, or **MTC (MIDI input)** and the MIDI input.
3. Choose the **Frame rate** the other machine uses and the **Start offset**: the timecode that matches the start of your song (often 01:00:00:00).
4. To lead with LTC: turn on **Send LTC** and choose an **LTC output channel** that carries nothing else. LTC *replaces* what plays on that channel; channels 1 and 2 are your main mix, so the window warns when you pick them. **LTC level** sets how loud the signal is (−24 to −6 dBFS); **User bits** are 8 hex digits sent with every frame. The status line shows **LTC ready (sends while playing)** until you press Play, then **LTC sending** with the outgoing timecode.
5. To send MTC: turn on **Send MTC** and choose the **MTC output**. If no output is chosen the status line says **MTC: choose an output**. The chosen output must also be turned on in **Settings > Audio & MIDI > MIDI devices**; otherwise the status line says so. Ready and sending use the same wording as LTC (**MTC ready…** / **MTC sending**). MTC uses the same frame rate and start offset; 23.976 is sent as 24 and 29.97 non-drop as 30 (the usual MTC practice), with the real frame timing. A full-frame message goes out on play, stop and every jump, quarter frames while playing.
6. Press Play on the leader. The follower's status line shows **Locking**, then **Locked** with the incoming timecode.

![Timecode sync in Settings › Audio & MIDI (Mirage theme)](images/timecode-sync.png)

![The same section in the Light theme](images/timecode-sync-light.png)

![Send LTC and Send MTC cards; the status line says the chosen MIDI output still has to be turned on in MIDI devices](images/timecode-sync-mtc.png)

**Toggle timecode leader** in Command Search turns sending LTC on or off with the channel you chose. Send MTC has its own switch in the section.

## Settings

| Setting | What it does |
|---|---|
| Source offset (ms) | Moves the follower to make up for delays on the way (cables, converters, the other machine's output latency). Positive when the timecode arrives late. |
| Freewheel (frames) | How long the follower keeps playing when the timecode drops out before it stops (default 8 frames). |
| Jump threshold (frames) | How far off the follower may be before it jumps to the right place (default 4 frames). |
| Resolve | **Jump** keeps normal speed and only jumps. **Varispeed** also trims the speed of the **video player** by up to 10 % to pull small differences in. The music transport always follows by jumping: the audio engine has no varispeed. |

**Test loopback** checks the LTC chain inside the audio engine without a cable: the reader decodes this computer's own leader signal. It needs Follow LTC and Send LTC on. It proves the settings and the decoder work; it says nothing about your cabling.

## Two-computer setup (picture on computer B follows computer A)

1. **Cable.** Computer A output channel N (line level, balanced if you can) to computer B input channel M. Keep the LTC path free of processing (no EQ, compression, noise suppression or "enhancements") and away from speakers: it is loud and harsh. For MTC, connect A's MIDI out to B's MIDI in.
2. **Computer A (leader):** Send LTC on, channel N, the project's frame rate, the start offset (for example 01:00:00:00).
3. **Computer B (follower):** Follow LTC, input channel M, the same frame rate and start offset. Use Resolve **Jump** for songs; **Varispeed** only helps the video player.
4. **Calibrate.** Play on A. On B compare something you can see or hear on both (a flash frame or a click) or record both outputs into one recorder and measure the difference. Enter it as B's **Source offset**. It is usually a few milliseconds.
5. **Lock time:** about three frames plus a short polling interval (about 0.15 s at 25 fps in our tests).

## Clock reference: timecode is position, not clock

Timecode tells the follower *where* the leader is, not its exact sample clock. Two computers with their own audio interfaces run at slightly different real sample rates (typically 10 to 100 parts per million apart). The follower measures that difference (the status line shows it as **drift … ppm** while locked) and stays in place by jumping, but audio recorded on both computers still drifts apart over a long take (100 ppm is 0.36 s per hour). For sample-locked long takes, connect the interfaces to a shared **word clock** (or AES / S/PDIF / ADAT clock) and video devices to **genlock**; keep timecode on top for position.

## Picture and sound inside this computer (Music Video studio)

In music and combined projects the sound sets the time. The picture follows it: small differences are evened out by playing the picture very slightly faster or slower, so you will not see a jump; after a jump in the music (loop or locate) the picture moves straight to the new place.

- This happens in the **Advanced** view of the **Music Video studio**, where the video and music lanes share one timeline. Press **Play** on the music transport and the preview starts with it; **Stop** pauses the picture on the exact frame where the music stopped.
- The speed change is at most 5 % and only lasts until the picture is back in step; the speed menu keeps showing **1x** and the preview's own sound keeps playing.
- If you pause only the picture while the music plays, it stays paused until you start the music again.
- With no audio device the music plays silently on the engine's own clock and the picture still follows it. Video-only projects are not affected: their preview keeps its own clock and never starts the audio engine.

## What was tested

| Tested | Not tested yet |
|---|---|
| LTC encode and decode at every frame rate and at 44.1/48/96 kHz, ±10 % speed, reverse, quiet (−46 dBFS), inverted and noisy signals, dropouts | A real cable between two computers |
| Leader follows play, stop and jumps; start offset; user bits | Third-party LTC generators and readers (video decks, lighting desks, other DAWs) |
| Follower lock time, jitter, freewheel, re-lock after a jump, drift measurement, timecode before the start offset | A one-hour drift measurement between two independent clocks |
| In the app: Test loopback locks at the start offset and follows the playhead | Interface input/output latency compensation |
| MTC quarter frames decoded from a MIDI input | MTC sent to a real MIDI interface and read by another device |
| Sending MTC: quarter frames leave the MIDI output in order at their due time, a jump or stop sends one full frame, the sent sets decode at 25 and 29.97 drop-frame | |
| Music Video studio: the preview follows the audio engine's silent clock within 6 to 11 ms while playing, follows a locate at once and stops on the master's frame | Picture against a real audio device's clock (lip-sync with real output latency) |

Frame rates: 23.976, 24, 25, 29.97 drop-frame, 29.97 non-drop and 30 fps.

## Related

- [Picture output](picture-output.md) — full-screen picture on a chosen display; when this computer follows LTC/MTC, the picture window follows the same chased transport sample (overlays show chased timecode).
