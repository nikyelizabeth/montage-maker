# Inactive tracks

Park a track you are not using. An inactive track stays in the project with all its settings, clips, inserts and plug-in slots, but it is not played or exported. Its hosted plug-ins stay loaded (so their settings are kept) but get no audio while it is inactive. This is experimental: turn on **Inactive tracks** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.14 release ships it.

![Track Inspector Inactive switch on for Audio A; arrangement header and mixer strip are dimmed](images/inactive-track-switch.png)

## Use it

1. Enable **Inactive tracks** in Settings → Labs.
2. Select a track and open its Track Inspector, then switch **Inactive** on. Or search **Toggle track inactive** in Ctrl K.
3. To change several tracks at once, pick strips in the Mixer (Ctrl or Shift click a strip name), select one of them, and use **Make N selected inactive** or **Make N selected active** in the Inspector.

![Two mixer strips picked; Inactive bulk buttons Make N selected inactive / active](images/inactive-track-bulk.png)

4. Switch **Inactive** off to bring the track back exactly as it was: levels, pan, inserts, sends, automation and clips are unchanged.

Each switch is **one undo step**; a bulk change is also one undo step.

## What it does

- Playback and export skip the track, so what you hear is what you export.
- A folder or group that is inactive makes the tracks inside it inactive too.
- Sends to an inactive return are ignored while it is inactive; the send settings are kept.
- Inactive tracks are dimmed in the arrangement header and mixer strip.
- Arming an inactive audio track for recording is refused: make the track active to record.
- Protected projects stay encrypted: the flag is project data only and nothing is written to disk in plain form.

## Shortcuts

No dedicated global shortcut. Use the Track Inspector or Ctrl K when Labs is on.

## Limits

- The flag is an on/off setting per track; there is no automatic reactivation.
- Hosted plug-ins of an inactive track stay loaded, so making a track inactive does not free their memory.
