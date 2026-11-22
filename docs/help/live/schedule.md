# Scheduled streams and recordings (in development)

You can save a future start for a Live stream or a local program recording. Schedules are stored with your profile (encrypted when the profile is protected). Live Studio is switched off in normal builds.

## Save a schedule

1. Open Live and fill in the **Go Live** server address if you are scheduling a stream.
2. In **Schedule**, choose a name, **Stream** or **Record program**, and a start time.
3. Tick the consent box (same meaning as pressing Go Live / Record yourself).
4. Press **Save schedule**.

Cancel removes a pending item. A missed start (for example after sleep past the grace window) is marked missed or refused — it does not silently catch up and go live.

## What is never stored

- Stream keys and tokens (those stay in the sealed key store).
- Anything that would unlock a locked profile by itself.

When the schedule fires, the app still refuses if Montage Mirage is locked or the stream key is missing. Jobs list shows pending schedules so you can cancel from there too.

## Private test

**Private test…** on Go Live asks whether this destination supports a private or unlisted test. A custom RTMP server does not — you see an honest unavailable message, and nothing goes public by default.

## Screenshot

![Live markers and schedule panel (Mirage)](images/live-markers-schedule-mirage-1366x768.png)

Harness: `planning/app/checks/live-markers-schedule-ui.mjs` (14/14).
