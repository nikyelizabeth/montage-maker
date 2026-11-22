# Adaptive bitrate (in development)

While you are live, Montage Mirage can lower the stream bitrate (and, if needed, the picture size) when the connection is struggling, then step quality back up when the network recovers. It is part of Live Studio, which is switched off for everyone except developers running test builds.

Adaptive bitrate only runs after you press **Go Live** to a server address you typed. It never opens a network connection by itself.

## What it does

- Watches [Stream health](health.md): send bitrate versus your target, dropped frames, and encoder load.
- Steps down one quality level at a time when congestion is clear.
- Waits through a short cooldown so quality does not flicker up and down.
- Steps back up only after the stream has looked healthy for a longer hold time.
- Stays above a minimum quality floor so the picture remains usable.
- Keeps your keyframe interval the same across steps so the timeline stays consistent for services that expect regular keyframes.
- Writes every step into the Stream health change log (as an “adaptive” entry). Your stream key and full server address never appear there.

Local **Record program** is separate. An adaptive step never stops or pauses recording, and recording never waits on the network or the encoder relaunch.

## When it is unavailable

If the current encoder path cannot change bitrate while live, Stream health / Go Live status reports adaptive bitrate as **unavailable** with a short reason. The app does not pretend a step happened.

Platform limits used for the quality ladder are a dated snapshot shipped with the app (safe generic caps). They are not downloaded from the internet.

## Limits today

- A quality step soft-relaunches the software encoder for the new bitrate/size. Viewers may see a brief reconnect-style glitch; audio on the stream is still the silent track for now.
- Checked against local test servers only. A real streaming service has not been tried here.
- Adaptive bitrate stays behind the Live Studio developer flag with the rest of Live.
