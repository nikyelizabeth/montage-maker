# Live Studio (in development)

Live Studio is switched off for everyone except developers running test builds. This page describes what it does today so it can become the full guide when it ships.

![Live filters Inspector (Mirage)](images/live-filters-mirage-1366x768.png)

![Live scene templates (Mirage)](images/live-templates-mirage-1366x768.png)

![Browser source authorize (Mirage)](images/live-browser-mirage-1366x768.png)

![Privacy curtain off (Mirage)](images/live-privacy-off-mirage-1366x768.png)

![Privacy curtain on (Mirage)](images/live-privacy-mirage-1366x768.png)

![Privacy curtain while recording (Mirage)](images/live-privacy-recording-mirage-1366x768.png)

## Import from OBS

You can import an OBS Studio scene-collection JSON you exported yourself. See [Import OBS scenes](obs-import.md). Plugins and remote URLs from the file are never loaded.

## Go Live

You can send the program to a server you type yourself. See [Go Live](go-live.md).

## Chat and alerts

[Chat and alerts](chat.md) shows sanitized messages when a chat service is available. Connect, disconnect, revoke and block lists are user-started; chat never starts at Go Live and never stops a stream.

## Live setup

[Live setup](setup.md) tests the server address you type and suggests size, frame rate and bitrate. Apply only saves the suggestion — it never starts a public stream.

## Stream health

While you are live, [Stream health](health.md) shows bitrate, dropped and skipped frames, encoder/CPU load and network warnings. Nothing secret appears there.

## Markers and schedule

[Stream markers](markers.md) mark moments in the local program recording (optional platform mark is opt-in and fail-safe). [Schedule](schedule.md) stores a future stream or recording start with explicit consent; locked profiles never unlock themselves.

## Live pro (1.8.6 panels)

These panels ship in development builds only. They do not turn Live on in ordinary installed apps. Journey stages J2-5 / J7-5 are **not** newly complete — see [Live pro rehearsal](../tutorials/live-pro-rehearsal.md).

- [Live captions](captions.md) — opt-in local speech-to-text overlay; mute/hide always win.
- [Auto scene switching](auto-switch.md) — speaker / app / timer / idle rules; manual cut disarms.
- [Live graphics](graphics.md) — lower third, name, scoreboard, timer, ticker, now playing (adds a new scene).
- [Soundboard](soundboard.md) — user audio pads; also [macro pads](macro-pads.md) and [creator lights](lights.md) (lights hardware untested).
- [Remote guests](guests.md) — invite UI only; guest media unavailable in this build.
- [Instant replay](instant-replay.md) — Keep last / Save last on the shared Capture ring.

## How to use it

1. Open the Live page. Add a scene, then add sources (camera, display, window, image, text or browser) and tick **Add to scene** for the ones you want.
2. Or pick a **Scene template** (Starting Soon, Be Right Back, Ending, Intermission, Countdown) and click **Apply template**. That adds a new scene and new text sources; it never replaces your existing sources. **Undo** reverses the apply in one step.
3. Pick a layout: single, side by side, picture in picture or grid. Without a picture frame the preview shows layout boxes; when a source has a picture frame, filters paint through the shared stack on that frame.
4. For a camera, display or window source, set **Mute**, **Gain** (-60 to +12 dB) and **Sync** (-500 to +500 ms).
5. Select a source, then use **Filters** to add crop, colour, LUT or chroma key. Bypass skips a step without removing it; **Reset** clears the stack; **Undo** restores the last edit.
6. Click **Use microphone** on a source to see its level meter. Your system asks permission first. Click **Mic on** again to turn it off. Leaving the page also turns it off.
7. Click **Record program** to start a local recording, and **Stop** (here or in the recording indicator) to finish it. Save the scene list with **Save scenes**.
8. Press **Privacy curtain** (or **Ctrl+Shift+H**) to hide the program behind a safe scene instantly. Queued capture frames are dropped so nothing sensitive leaves preview or local recording. **Stop** stays available while the curtain is on. Press **Lift curtain** (or the same shortcut) to return.

## Privacy curtain

The privacy curtain is one control for preview, local program recording and (later) virtual camera output. It switches to a built-in **Privacy** safe scene and paints a dark slate with large **Privacy** / **Be right back** text — it does not pause or disable **Stop**. A short note names the safe scene and which scene lift restores; the safe scene is marked System and cannot be deleted while the curtain is on. Hover the button for the **Ctrl+Shift+H** shortcut (also in Ctrl K). If the system cannot quiet desktop notifications while you record, Live shows a short warning; recording still works. Turn off system notifications yourself when you need silence. Automation never drives the curtain (it is not in the exposed-commands list).

## Scene templates

Templates are Live-only waiting cards. They are not the Video studio Intro/Outro/Break title cards. Colours and fonts come from the built-in Live brand style today (Space Grotesk / Inter / Share Tech Mono / Courier Prime, SIL OFL). When the shared brand kit ships, the same apply path will take those colours, fonts and logo. A missing logo or unknown font is reported in the panel — the template still applies without inventing assets. Countdown templates store remaining seconds on the text source; edit the seconds before apply if you need a different start.

Quick, Standard and Pro all see the same templates when Live is on; nothing is hidden by mode. Effect presets stay in the sealed profile store (encrypted when the profile is protected). Live templates themselves are a built-in catalogue; your saved scene list still uses the sealed Live store.

## Filters

Filters reuse the shared picture operations (crop, colour grade, LUT, chroma key). Only live-safe steps are offered. Preview and program use the same compositor path so filters match on both. If a LUT is not loaded, or the picture backend is missing, that step is skipped and the picture is left unchanged — nothing is faked.

## Auto-framing

Auto-framing gently crops and zooms to keep a face in view. It is off until you turn it on for a source, and it needs the small **face model**: choose **Download face model** in the source settings (it is only downloaded when you ask, and checked against a pinned fingerprint before it is used). Without it Live says so and leaves the picture unchanged.

![Auto-framing turned on before the face model is installed: the Download face model button is shown and the picture is unchanged](images/live-auto-framing-missing-model.png)

With the face model installed, the crop follows the face as it moves. The picture below is a drawn test face (not a real camera), zoomed 1.5 and centred on the face although it sits right of centre in the camera picture:

![Auto-framing with the face model installed: the picture is zoomed and centred on the face](images/live-auto-framing-follow-face.png)

- Everything runs on this computer, in a separate helper process. Pictures are never sent anywhere.
- Live sends a small (320 pixel wide) copy of the picture a few times a second. If the helper is slow the last position is kept for a moment and then the crop eases back; the program picture never waits for it.
- Library image sources are never analysed. The helper stops when you lock the app, stop Live, raise the privacy curtain, or remove the model.
- Tracking accuracy on real cameras is **hardware unverified**: it has been tested with test pictures only.

## Browser sources

Browser sources show a web overlay (for example an alert widget) inside the Live program. They are sandboxed: no Node, no app preload, no arbitrary file access, and each source uses its own in-memory session so cookies and cache are never shared with the Browser workspace or another profile.

1. Add a source and set **Kind** to **Browser**.
2. Type an **http** or **https** address and click **Authorize**. Nothing loads until you authorize. There is no default remote URL.
3. Click **Revoke** to remove that source and wipe its session storage.
4. Protected profiles refuse browser sources under the current policy.

If the overlay crashes or overloads, Live paints a safe fallback frame so a local program recording can continue. Browser sources never send the program over the network.

## Virtual camera

Virtual camera output lets another app pick Live as a camera. It is off until you start it, shows an output indicator while on, and stops when you press Stop, lock, or the device is lost. With the privacy curtain up, only the privacy slate is sent: no camera frame reaches the virtual camera.

**Availability today:** no virtual camera adapter is bundled on Windows, macOS or Linux, so Live reports it as unavailable and says why. Each platform needs a signed driver or extension, which is an owner decision and is never installed or signed automatically. Nothing is measured in a receiving app yet.

## Current limits

- The microphone drives the level meter. It is not yet mixed into the recorded file, and system audio is not offered yet.
- Audio is kept in memory only and is never written to disk by Live itself.
- While protected media is open, system and project audio are refused for Live; a microphone still works.
- Live camera capture into the preview is not finished yet. When a picture frame is present (including test fixtures), filters already paint through the shared preview/program stack; otherwise you still see layout boxes.
- Browser source picture capture into the program compositor is dry-run / placeholder until a real overlay session is attached; Authorize and Revoke already enforce the sandbox policy.
- Brand kit (SF-8) is not shipping yet; templates use the built-in Live style until it does.
- System-wide notification quiet mode is not available through a supported OS API on every platform yet; Live warns and continues. Real-device notification evidence needs an owner-present run.

## What it will never do without you

- Start recording or open a microphone by itself. Every start needs your click and the system's permission.
- Send anything over the network. Broadcasting only starts when you press **Go Live** (see [Go Live](go-live.md)).
- Write an unencrypted recording for a protected profile: it uses the same Capture recorder, which encrypts before anything reaches the disk and keeps saved segments if interrupted.
- Silently overwrite your sources when you apply a template. Apply only adds; Undo restores.
