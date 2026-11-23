# Soundboard, macro pads and lights (in development)

The Live **Soundboard** panel fires user-chosen audio files. The same pad runtime also drives **macro pads** (hotkey / MIDI / HID → scene, mute, marker, replay or soundboard) and optional **creator lights** cues. All of this stays behind the Live Studio development flag.

No screenshot yet: the in-app harness is paused for this build.

## Soundboard pads

1. Open the Live page and find **Soundboard**.
2. Type a **local** audio file path (wav, mp3, flac, ogg, m4a or aac) and press **Add pad**. Remote URLs, UNC shares and `..` paths are refused.
3. Press a pad to play; press again to stop when it is playing. **Stop all** ends every pad.
4. Locking the session stops every playing pad. Pads are stored per profile; nothing is bundled as sample audio (no licence pack).

An optional looping **music bed** can be marked to duck under voice. Ducking is a descriptor for the mixer’s existing sidechain compressor — there is no second duck stack in Live.

## Macro pads

Macros bind a trigger to one action:

| Action | Effect |
|---|---|
| scene | Cut to a scene id |
| mute | Mute a source |
| marker | Drop a stream marker label |
| replay | Save last (same path as Instant replay) |
| soundboard | Start/stop a sound pad |

Triggers may be a hotkey, a MIDI note (`ch:note`) or an HID usage. Imports are plain data and are validated; nothing in them can run code. Duplicate triggers are dropped.

## Creator lights

Lights are **opt-in** and **local** only. A cue maps an event (`scene:<id>`, `live:start`, `live:stop`, `marker`, `mute`) to a colour and brightness. The adapter contract never changes device settings beyond colour/brightness, never leaves the user’s own LAN device, and never runs on the audio thread.

**Hardware status:** no OWNER-PRESENT light hardware evidence is claimed here. Until a real adapter is bound and tested, cues are a stub (`none`). Do not treat lights as proven on a stage.

## Limits today

- Without a real player wiring, pads stay silent rather than faking playback.
- Replay / duck apply may be no-ops until Live binds those sinks; the panel still tells you when a press was refused (locked, not armed, and so on).
- Live Studio is not on in ordinary installed apps.

## What it will never do without you

- Ship or download bank audio.
- Talk to a cloud light service.
- Fire pads while the session is locked.
