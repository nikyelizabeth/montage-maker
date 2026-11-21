# Live Studio (in development)

Live Studio is switched off for everyone except developers running test builds. This page describes what it does today so it can become the full guide when it ships.

## How to use it

1. Open the Live page (in a test build with the Live flag: the page pill's **Live** entry, or Ctrl K › Live). Add a scene, then add sources (camera, display, window, image or text) and tick **Add to scene** for the ones you want.
2. Pick a layout: single, side by side, picture in picture or grid. The preview shows the layout boxes only; it is not a live picture yet.
3. For a camera, display or window source, set **Mute**, **Gain** (-60 to +12 dB) and **Sync** (-500 to +500 ms).
4. Click **Use microphone** on a source to see its level meter. Your system asks permission first. Click **Mic on** again to turn it off. Leaving the page also turns it off.

   ![A camera source with the microphone on and its level meter moving](images/live-mic-row.png)
5. Click **Record program** to start a local recording, and **Stop** (here or in the recording indicator) to finish it. Save the scene list with **Save scenes**.

## Current limits

- The microphone drives the level meter. It is not yet mixed into the recorded file, and system audio is not offered yet.
- Audio is kept in memory only and is never written to disk by Live itself.
- While protected media is open, system and project audio are refused for Live; a microphone still works.

## What it will never do without you

- Start recording or open a microphone by itself. Every start needs your click and the system's permission.
- Send anything over the network. Live broadcasting is a later, separate feature.
- Write an unencrypted recording for a protected profile: it uses the same Capture recorder, which encrypts before anything reaches the disk and keeps saved segments if interrupted.
