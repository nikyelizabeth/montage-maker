# Low-latency recording

Some plugins (look-ahead limiters, linear-phase EQs, some reverbs) need extra time to work. To keep every track in time, the app delays the whole mix by the slowest plugin. While you record, that delay can make an instrument or an internal source feel late. **Low latency** stops delaying the tracks you are recording.

![Recorder in the Mixer's Tools: the Low latency toggle is on and the Live readout shows the delay of the armed tracks](images/low-latency-recording.png)

## How to use it

1. Open the **Mix** view and the **Tools** section, where the recorder strips are.
2. Arm the strips you want to record (the **R** button).
3. Press **Low latency** in the recorder row. You can also search **Low-latency recording** in Ctrl K.
4. While it is on, **Live: x.x ms** next to the latency readout shows how late the armed tracks still are against the timeline.
5. Press **Low latency** again to turn it off.

## What it changes

- The armed strips' tracks, and the buses they feed, are **not delayed** to line up with slower plugins on other tracks.
- Their **own** plugin latency stays: a slow plugin on an armed track still delays that track.
- Arming or disarming a strip updates which tracks count as live.
- Inputs you monitor directly (the **M** button) do not pass through the tracks, so they are not affected. The mode mainly helps sounds that play through a track, such as instruments and internal sources.

## The trade-off

While it is on, the armed tracks play **earlier than the rest of the mix**, by up to the difference between the normal delay and the Live readout. Recordings of a track, a bus or the master (**Print the mix**) are still placed in time. When you turn it off, playback is exactly in time again.

## Limits

- You **cannot change it during a take**: the toggle is greyed out while recording. Set it before you press Record.
- It is **never saved** in the project. Opening another project, closing the project, or restarting the app turns it off.
- It needs the audio engine to be running.
