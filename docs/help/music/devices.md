# Choose audio and MIDI devices

Audio device setup chooses the input/output used by Music Studio. Development MIDI setup selects explicit ports; a port connection alone does not provide an instrument or durable MIDI recording.

## Use it

1. In Music or Music Video Studio, open **View › Audio device setup…** (or Ctrl K and type *Audio device setup*). Choose the available backend/output/input, sample rate and buffer settings, then apply/open as offered.

   ![View menu with Audio device setup…](images/device-setup-view-menu.png)
2. Open **Advanced: latency & dropouts** to read the actual buffer, latency and dropout statistics (closed by default). Some drivers use a fixed actual buffer/rate; requested values do not guarantee lower latency.
   - **Buffer size** lists the sizes the open device reports (16, 32, 64 … 4096, and 8192/16384 where the device offers them). If the device reports none, the standard list 16–4096 is shown.
   - **16 and 32 frames**: very low latency, may cause dropouts on busy projects; plugins hosted out of process add one buffer.
   - **4096 frames and above**: highest latency (about 85 ms at 48 kHz for 4096). For very heavy mixing or playback only, not for recording or live playing. Offline render and export do not use the device buffer.
   - If a saved size is not supported by the device, the nearest supported size is used with a notice, and your saved choice is kept.
   - **Use low-latency buffer while recording** (off by default; sizes up to 2048 only, default 128): while a track is armed or monitoring, the device is reopened at the chosen recording size, and it returns to your normal size once nothing is armed and no take is running. Reopening briefly interrupts audio, so it happens when you arm or stop, never during a take (a running take is never touched). If the device does not offer the size, the nearest supported size is used and a notice says so; if the device cannot be reopened at that size it goes back to the previous size. Your saved device choice is never rewritten. The recording size is saved with your profile (encrypted in a protected profile).

     ![The recording buffer setting in Audio Device Setup](images/rec-preset-setting.png)
   - A take reports the dropouts (xruns) counted since it started, not the device's lifetime total.
   - **Dropouts per minute** shows how many dropouts happened over the last minute while the device is open (it appears after about 10 seconds). A steady number above 0 means the buffer is too small for the project: choose a larger buffer.
3. For MIDI development controls, select named inputs/outputs and choose **Connect selected inputs/outputs** explicitly. **Refresh MIDI devices** updates discovery; **Disconnect** closes the chosen ports. Missing saved ports do not silently connect another device.
4. Dedicate output ports to this app: MIDI cancellation/Stop/close attempts all-channel sustain/all-notes/all-sound reset. Do not share a port with another active performance that must keep sounding.

## Explanations in the setup window

The setup window keeps explanations out of the way: point at (or Tab to) the small **i** button next to a setting to read it; click it to keep it open, Esc closes it. The same texts are here:

- **Input device**: the input is listed only; monitoring is off, nothing from the input is played back (point at the field or at the **Input** meter for this hint).
- **Test tone** (i): low level, fades in and out, stops by itself after 3 seconds.
- **Measure round trip…** (i): connect the named output to the input chosen under **Record input** (default Input 1, remembered per input device; list is Input 1…8), turn monitoring off, then measure. With ASIO and another output pair chosen, the text names that pair's first output (for example "output 3").
- **Output channels** (i, ASIO only): shown when the driver has one output pair, so the list cannot be changed.
- **Preview conversion quality** (i) and **Recording buffer** (i): see the sections above and below.
- **Processing threads** (i): how many CPU cores mix your tracks; see [Processing threads](processing-threads.md).
- **Sampler memory** (i): how much memory long sampler samples that play from disk may use; applies the next time the audio engine starts. See [Long samples play from disk](sampler.md#long-samples-play-from-disk).
- **MIDI inputs** (i): choose inputs, then connect explicitly. Connecting does not start recording. Missing or interrupted inputs stay disconnected until you reconnect them. MIDI recording controls are not available yet; input activity alone never creates a recording.
- **MIDI outputs** (i): connect explicitly. Connecting, disconnecting or stopping playback releases sustain and silences all 16 channels on these outputs; use dedicated ports for this project. Connections are remembered but never reopened automatically. Track routing and MIDI recording controls are not available yet.

Notices such as "does not offer a 512-frame buffer; using 480 frames. Your saved choice is kept." are shown as yellow warnings: the app adapted and nothing is wrong with your settings. Real failures (a device that cannot be opened) are shown as errors.

![Audio device setup: status line with Refresh devices, a buffer notice, the device fields and the i buttons](images/audio-device-setup.png)

## Round-trip latency

Drivers report their own input and output latency, and they often report less than the real delay. You can measure the real delay once per device and setting, and new recordings are then lined up with your measurement instead of the driver's figure:

1. Choose the output device and an **Input device** in **Audio device setup…**.
2. Connect the open output of your interface to the input you will choose under **Record input**, and turn direct/input monitoring off. **Record input** defaults to Input 1 and is remembered per input device; the list is fixed Input 1…8 (the service refuses a channel the open device lacks). With ASIO, the click plays on the **Output channels** pair you chose: for the pair starting at output 3, connect output 3 to the chosen record input (the confirm names the right output).
3. Click **Measure round trip…** next to the **Round-trip latency** value. A small confirm opens first and nothing plays yet: "Connect output 1 to input 1 with a cable and turn monitoring off. A short click plays on output 1." Choose **Record input** (Input 1…8), then click **Measure** to play one short click on the open output pair and listen on that record input for about a second. **Cancel** or Esc closes the confirm without playing anything. By keyboard: Tab to **Measure round trip…**, Enter opens the confirm (focus starts on Cancel), Esc closes it.

   ![The confirm before measuring: cable instruction, Record input select (Input 1…8), Measure and Cancel](images/round-trip-confirm.png)

**Round-trip latency** then reads **Measured: X ms (date)**.

![Round-trip latency after a measurement: Measured: X ms (date) (test preview of an ASIO driver)](images/round-trip-measured.png)
 The measurement is kept in your profile for this driver, buffer size and sample rate; change one of them and measure again. Without a measurement the row shows the driver's figure as **Reported: X ms**, or **not measured** when the driver reports nothing.

The Record panel's latency line shows the same choice: **Measured round trip X ms** when a measurement exists for the open driver, buffer size and sample rate (takes are moved earlier by exactly that), otherwise **Reported latency in … ms + out … ms**. It updates when you change the device or measure again.

If no clear click comes back you see **No loopback signal found. Connect output 1 to input 1 and try again.** (with ASIO, the output of the open pair) and nothing is saved. Measuring is not possible while a take is recording.

![Round-trip latency with Measure round trip… and the no-loopback notice (no cable connected)](images/round-trip-no-loopback.png)

## If the audio device is unplugged

- In the Music Studio the status line reads **Audio: unavailable.** with the reason.
- In the Music Video studio the same text appears in the status strip at the bottom of the window (for example **Audio: unavailable. device removed**). It goes away when the device is open again. Tested with a simulated unplug on a Focusrite interface (WASAPI shared): the device reopened on replug and the song kept playing. Your project is not changed.
- If the device does not come back, open **Audio device setup…** and choose it again.

  ![The Music Video studio status strip while the audio device is unplugged](images/music-video-device-unplugged.png)

## High sample rates and conversion quality

- The sample-rate list goes up to 176400 Hz and 192000 Hz when your device offers them. A saved rate that the device lacks falls back to the nearest supported rate, and a notice says so.
- 176400 and 192000 Hz need about 4 times the CPU, memory and disk space of 48000 Hz (a measured 4-second offline render took 3.8 times as long as at 48000 Hz). The setup panel shows a hint at these rates. Use them only when you need them.
- **Preview conversion quality** applies to live playback of audio files whose sample rate differs from the project. **Highest** is the default. **Fast** is lighter on the CPU, with a small loss near the top of the band (about 0.7 dB down at 18 kHz in our measurement). Export, bounce and freeze always use Highest.

## Shortcuts

No dedicated device-setup shortcut is registered. Use **View › Audio device setup…**, Ctrl K, or Settings › Audio & MIDI; MIDI connection requires explicit user action.

## Limits and troubleshooting

Windows WASAPI has recorded service tests. ASIO is not enabled in the builds you can install: the **Driver** list shows ASIO as "not available in this build". In internal test builds only (until the Steinberg ASIO agreement is countersigned), ASIO adds:
- one ASIO driver for both input and output; buffer sizes and sample rates are the ones the driver reports once it is open;
- **Output channels** lists the open driver's outputs in stereo pairs (for example "Line 3 / Line 4"); the mix plays on the pair you choose (the first pair by default), and the choice is saved. With only one pair the list is greyed out and its **i** says "This driver has one output pair." **Input channels** shows the input names: all inputs are open and the first input is the recording default;
- **Driver settings…** opens the driver's own settings window; the device is read again when you close it;
- if the driver fails to open (for example another application is using it) or disappears, the app switches to WASAPI (shared) and says so. ASIO stays your saved choice and is tried again next time; **Use WASAPI** switches for good. A driver that stops the audio engine is not loaded again until you restart the app.
- when the driver resets itself (you changed its buffer or rate, or its clock changed), playback stops and the device is opened again with the new setting.

![The ASIO fallback notice with Use WASAPI, the channel rows and Driver settings… (internal build)](images/asio-fallback-notice.png)

ASIO® is a registered trademark of Steinberg Media Technologies GmbH.

Do not assume the label of another backend means it ships here. Physical MIDI timing/loopback and macOS/Linux are untested. Driver acceptance of a reset is not proof a physical synth received it. There is no automatic reconnect or silent port fallback; reconnect deliberately after device/lock changes.

Protected preferences are encrypted and real ports close at lock/decoy transitions. A locked profile cannot use real-profile MIDI settings. If no device appears, verify OS availability and Refresh; do not install a driver or accept a licence just to dismiss an error without the owner's normal setup decision. Device setup does not complete MIDI instrument/piano-roll features.

## Interface levels and evidence

Use current controls; full three-level UI is planned. MIDI port pages describe the1.6.7 development foundation rather than claiming released1.6.6 MIDI recording. Prior real-app port harness checks are recorded in the task log; the general [Music screenshot](basics.md) shows the setup entry point. Physical device validation remains outstanding.

## Settings hardware setup wizard

1. Open **Edit > Settings** (or **Preferences**) and choose **Run setup wizard**. It opens Audio & MIDI even if you were viewing a different settings section.
2. Choose your audio devices. **Looking for audio devices** appears during discovery; an empty completed list says **No devices found**. **Closed** means the engine has no open device, even if devices are listed.
3. Choose **Next: MIDI** to bring the MIDI inputs into view. Select named ports and connect explicitly. **Back** returns to the audio controls; **Next: cameras** opens Cameras & capture.
4. Choose a camera and press **Preview** to start its preview. Until then, the preview label says **Press Preview to start the camera**. **Stop preview** stops it.
5. **Next: done** opens the review step. **Finish** closes the wizard; it does not test hardware. Choices are saved by the individual controls. Rail checkmarks show earlier steps, not a passed hardware test. Section reset is not offered.

![MIDI step in the Settings hardware wizard](images/settings-midi-wizard.png)
