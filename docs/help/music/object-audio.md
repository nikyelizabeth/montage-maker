# Object audio

A track can be a positioned **object**: a point source with an azimuth, elevation, distance, size and gain, placed in the room of a surround master (LCR, 5.1, 7.1 or 7.1.4). In this version the surround mix is still **folded to stereo** for playback and export, and objects play at their **stored** position (object automation lanes are recorded and saved but the engine does not follow them yet).

> Object audio is unfinished work: it shows only in development builds. Turn it on in **Settings → Labs → Object audio**, and set a surround **Master format** first (see [Surround panner](surround-panner.md)).

## Make a track an object

1. Select an audio track and find **Make this track an object** in the Inspector, below the surround panner.
2. Press it. The track now has two views and number fields. **Remove object** returns the track to normal panning. Both are one Undo step.

## Place it

- **Top view** (front is up, you are in the middle): drag to set azimuth and distance. The dashed ring is one reference distance.
- **Side view** (front is right): drag to set elevation.
- **X / Y / Z** fields: type a position (x = right, y = front, z = up). The fields convert to the same azimuth, elevation and distance.
- **Keyboard** (click or Tab to a view): **Left / Right** turn it by 5° (**Shift**: 1°), **Up / Down** change elevation, **Alt+Up / Alt+Down** change distance, **Home** puts it in front at ear level, **Esc** cancels a drag.
- **Distance**: 1 is the reference distance; further away is quieter (1 / distance).
- **Size**: 0 % is a point, 100 % spreads the object over every speaker of its ring.
- **Object gain**: extra level in dB.

Every drag or slider move is **one Undo step** when you let go. On a locked strip both views and all fields are turned off.

## Automate it

With the track's automation mode on **Write**, **Touch** or **Latch** and the transport running, a move is recorded into the lanes **Object angle**, **Object elevation**, **Object distance**, **Object size** and **Object gain**.

## Limits

- Playback and export fold to stereo; there is no multichannel output or binaural rendering yet.
- Mono or stereo audio tracks only; beds (fixed layouts) have no panel yet.
- Object lanes are saved with the song but not followed by the audio engine yet.
