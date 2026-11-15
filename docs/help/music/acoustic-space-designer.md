# Acoustic Space Designer: measure a room

Turn a real room (a kitchen, a stairwell, a church) into a space the **convolution reverb** can play. Mirage plays a sine sweep through your speaker, records it with your microphone, works out the room's impulse response and saves it in the project as a **space**.

You need: an audio device open in Music Studio with an output (speaker) and an input (microphone). Put the speaker where the sound should come from and the microphone where the listener should be.

## Open it

- In **Effects on <track>**, open a **Convolution reverb** and press **Measure a room…** (under **Import impulse response…**).
- Or Ctrl K **Measure a room…**: it opens the convolution reverb you are editing, else the first one on the selected track (with no convolution reverb there, the effects dialog opens so you can add one).

The wizard has three steps: **Level check**, **Sweep**, **Result**.

## 1. Level check

![Measure a room, step 1: Test level -12 dBFS, Microphone input 1, Play test sweep, and the verdict Good level (peak -12.0 dBFS)](images/space-designer-level.png)

1. Pick the **Test level** (-24, -18, -12 or -6 dBFS; how loud the sweep plays) and the **Microphone input** the microphone is on.
2. Press **Play test sweep**: a 1-second sweep plays and the wizard says what came back:
   - **Good level** (peak shown): go on.
   - **Quiet**: it works, but a louder test level or more microphone gain gives a cleaner room.
   - **Too loud: the recording clipped**: lower the test level or the microphone gain, then test again.
   - **Nothing came back**: check that the speaker plays, the microphone is on the chosen input and its gain is up.
3. **Next** is available after a Good or Quiet result.

## 2. Sweep

![Measure a room, step 2: Sweep length 3 s, 6 s or 10 s and Start measuring](images/space-designer-sweep.png)

Choose the **Sweep length** (3, 6 or 10 seconds; longer sweeps give a cleaner result in a noisy room) and press **Start measuring**. Keep the room quiet: the sweep plays, then 2 seconds of the room's tail are recorded. A progress bar shows the time left.

**Cancel measuring** throws the result away (the sweep may still finish playing).

## 3. Result

![Measure a room, step 3 in the Light theme: the impulse response overview, Trim start, Length, Fade in, Fade out, Low cut, High cut, Normalise, Reverse and Name, with Measure again, Cancel and Save space](images/space-designer-result.png)

The overview shows the measured impulse response (loudness over time) with its length, rate and the recorded peak. Shape it before saving; the overview follows every change:

- **Trim start** (0–1000 ms) cuts the beginning; **Length** keeps that many milliseconds (at most 12 seconds; at 0 it shows **All** and keeps the whole response).
- **Fade in** (0–1000 ms) and **Fade out** (0–3000 ms, raised-cosine) soften the ends.
- **Low cut** (Off, 40, 80, 120, 200 Hz) and **High cut** (Off, 4, 8, 12, 16 kHz) thin out rumble or darken the space.
- **Normalise to -1 dBFS** (on by default) evens out the level; **Reverse** plays the room backwards (reverse reverb).
- **Name** the space (empty = *Measured space*).

**Save space** adds the space to the project and sets this convolution reverb to play it: one Undo step, **Save space**. **Measure again** goes back to the sweep.

Every step has **Cancel** next to its main button (while a sweep plays it is **Cancel measuring**). On the Result step, **Cancel**, × or Escape first ask **Discard this measurement?**: **Keep editing** (the default) goes back to the result, **Discard** closes the wizard and drops the measurement.

## Use a saved space

![The convolution reverb with IR source Own file, Saved space Test room and the readout Test room · 1.99 s · mono](images/space-designer-saved.png)

Every convolution reverb in the project lists the saved spaces under **Saved space**. Choosing one makes that reverb play it (one Undo step, **Choose space**); the readout names the space, its length and *mono*. This works in Music Studio and in Music Video (everywhere the convolution reverb is).

## Privacy and storage

- The measured recording stays in memory in the app until you save; closing the wizard or locking drops it. The wizard only ever receives the small overview, never the recording.
- A saved space is project audio like an imported clip. In a protected project or profile it is stored encrypted and only decrypted in memory, never written to disk unencrypted. In a plain project it is a WAV file in the app's data folder (the same room saved twice is stored once).
- If a saved space's file is missing later, the reverb never goes silent: the built-in space plays and the editor says why.

## Limits

- One microphone = a **mono** space. Stereo (two measurements combined) is not available yet.
- **Editing an imported impulse response file** with these controls is not available yet; only measured rooms can be shaped.
- Video Studio has no effect chain yet, so dialogue room matching there is not available.
- Ctrl K **Measure a room…** is not reachable from the automation API (it plays sound and records the microphone).
- Music Studio is behind the development `musicStudio` flag.

See also [Built-in effects › Convolution reverb](effects.md) and [Audio devices](devices.md).
