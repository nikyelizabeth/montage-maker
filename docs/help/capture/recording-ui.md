# Record your screen (in development, off by default)

Status: the controls exist but are **switched off in normal builds**. Only a development build with the capture flag turned on shows them. Nothing on this page is available to people using a release yet. Real-device checks have not been run (owner not present).

## Where it is (when switched on)
Settings, then Cameras and capture, below the camera preview.

## Record
1. Press **Record screen…**.
2. Choose the screen in the dialog. Cancel records nothing.
3. A **Recording your screen** line with **Pause** and **Stop** stays visible the whole time. Closing the shared screen from the system also stops the recording.

## After recording
- Finished recordings are listed under the recording controls with the screen name and time. Recordings made in a private profile are marked **Private** and stay encrypted on disk.
- **Discard** removes one recording. It only runs when you press it, and never for a recording that is still running.

## After a crash
If the app closed during a recording, a notice lists the interrupted recording. What was already saved is kept. Nothing is deleted unless you press Discard.

## Not done yet
- Choosing a single window or a region.
- Real-device runs and screenshots (the harness needs an owner-attended session).

Tests: `test/capture-record-ipc.test.ts`.
