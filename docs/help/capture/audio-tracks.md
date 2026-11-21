# Capture audio tracks

Status: engine only. There is no screen or button for this yet, and no real microphone or system-audio source is connected. It was tested with a dry-run (null) device and synthetic audio.

A capture can keep each audio source on its own track: system sound, microphone and, where the system allows it, one app's sound. An optional **Mixed** track is the sum of the others.

- **You choose the sources.** Only sources you have granted are recorded. A revoked, disconnected or unsupported source is skipped and the reason is shown; nothing else is recorded in its place.
- **Tracks stay in sync.** All tracks share one capture clock. They must start and end within 20 ms of each other; a larger gap, or any audio the writer had to drop, is reported with the capture.
- **Never blocks.** If the disk falls behind, new audio chunks are dropped and counted instead of making the audio source wait.
- **Private.** Tracks are saved like any other capture: encrypted in a protected profile, with no unencrypted temporary copy. A locked profile cannot record or read them.
- **Opening in a studio.** Video Studio and Music Studio read the saved track layout and show one lane per track, each with its own offset. The Mixed track is added muted so it does not double the others.
  (The lane layout is built and tested; the on-screen Open button is not connected yet.)
- **Limit.** At most 8 tracks per capture.

Not yet verified: real microphone and system-audio recording on hardware (needs the owner present).
