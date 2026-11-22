# Stream markers (in development)

Markers mark a moment in the local Live program recording. They are part of Live Studio, which is switched off for everyone except developers running test builds.

## Add a local marker

1. Start **Record program** on the Live page (or be recording while live).
2. Press **Marker** in **Go Live**, or **Ctrl+Shift+M** (shown on the Marker control). The chord does not steal timeline **M**.
3. The mark is saved with the recording (same marker model as screen capture). Names never include a stream key.

**M** on the timeline is the project marker shortcut; Live’s **Marker** button / **Ctrl+Shift+M** is for the program recording.

## Platform mark (opt-in)

Tick **Also try platform mark (opt-in)** only if you want a mark on a connected platform as well. Without a saved mark token, the platform side is refused safely — the local mark is still kept when you are recording. This build has no platform mark service connected; the control stays honest.

## Privacy

Stream keys and mark tokens are never shown in marker notices. Markers are not written while Live Studio is off.

## Screenshot

![Live markers and schedule panel (Mirage)](images/live-markers-schedule-mirage-1366x768.png)

Harness: `planning/app/checks/live-markers-schedule-ui.mjs` (14/14).
