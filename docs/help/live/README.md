# Live Studio (in development)

Live Studio is switched off for everyone except developers running test builds. This page describes what it does today so it can become the full guide when it ships.

![Live filters Inspector (Mirage)](images/live-filters-mirage-1366x768.png)

![Live scene templates (Mirage)](images/live-templates-mirage-1366x768.png)

## How to use it

1. Open the Live page. Add a scene, then add sources (camera, display, window, image or text) and tick **Add to scene** for the ones you want.
2. Or pick a **Scene template** (Starting Soon, Be Right Back, Ending, Intermission, Countdown) and click **Apply template**. That adds a new scene and new text sources; it never replaces your existing sources. **Undo** reverses the apply in one step.
3. Pick a layout: single, side by side, picture in picture or grid. Without a picture frame the preview shows layout boxes; when a source has a picture frame, filters paint through the shared stack on that frame.
4. For a camera, display or window source, set **Mute**, **Gain** (-60 to +12 dB) and **Sync** (-500 to +500 ms).
5. Select a source, then use **Filters** to add crop, colour, LUT or chroma key. Bypass skips a step without removing it; **Reset** clears the stack; **Undo** restores the last edit.
6. Click **Use microphone** on a source to see its level meter. Your system asks permission first. Click **Mic on** again to turn it off. Leaving the page also turns it off.
7. Click **Record program** to start a local recording, and **Stop** (here or in the recording indicator) to finish it. Save the scene list with **Save scenes**.

## Scene templates

Templates are Live-only waiting cards. They are not the Video studio Intro/Outro/Break title cards. Colours and fonts come from the built-in Live brand style today (Space Grotesk / Inter / Share Tech Mono / Courier Prime, SIL OFL). When the shared brand kit ships, the same apply path will take those colours, fonts and logo. A missing logo or unknown font is reported in the panel — the template still applies without inventing assets. Countdown templates store remaining seconds on the text source; edit the seconds before apply if you need a different start.

Quick, Standard and Pro all see the same templates when Live is on; nothing is hidden by mode. Effect presets stay in the sealed profile store (encrypted when the profile is protected). Live templates themselves are a built-in catalogue; your saved scene list still uses the sealed Live store.

## Filters

Filters reuse the shared picture operations (crop, colour grade, LUT, chroma key). Only live-safe steps are offered. Preview and program use the same compositor path so filters match on both. If a LUT is not loaded, or the picture backend is missing, that step is skipped and the picture is left unchanged — nothing is faked.

## Background blur / removal and auto-framing (controls added; no model yet)

Select a camera source and open **Background and framing** in the Inspector. You can turn on background blur or removal (mode, quality, strength, feather) and auto-framing (zoom, smoothness, speed). Both are off by default and only start when you turn them on. Changes can be undone like other scene edits.

Auto-framing uses a small face-detection model (YuNet, MIT licence). When it is not installed, turning auto-framing on shows a **Download face model** button; the download happens only when you press it, and the file is checked against a pinned hash before use. The in-app download button and the verified model loader are in place, but the frame-by-frame connection to the Live preview is not finished yet, so framing does not move the picture yet, and accuracy with a real camera is hardware unverified. There is no background segmentation model yet, so background blur/removal shows a notice ("no local model is installed") and your picture is left unchanged. Preview and program use the same path, so they will match once a model is available.

They run only on your computer, with no frame ever sent anywhere. If the local model is missing, fails or is too slow, the effect switches itself off with a short notice and your picture and recording carry on unchanged. Turning auto-framing off returns your own crop exactly.

## Current limits

- The microphone drives the level meter. It is not yet mixed into the recorded file, and system audio is not offered yet.
- Audio is kept in memory only and is never written to disk by Live itself.
- While protected media is open, system and project audio are refused for Live; a microphone still works.
- Live camera capture into the preview is not finished yet. When a picture frame is present (including test fixtures), filters already paint through the shared preview/program stack; otherwise you still see layout boxes.
- Brand kit (SF-8) is not shipping yet; templates use the built-in Live style until it does.

## What it will never do without you

- Start recording or open a microphone by itself. Every start needs your click and the system's permission.
- Send anything over the network. Live broadcasting is a later, separate feature.
- Write an unencrypted recording for a protected profile: it uses the same Capture recorder, which encrypts before anything reaches the disk and keeps saved segments if interrupted.
- Silently overwrite your sources when you apply a template. Apply only adds; Undo restores.
