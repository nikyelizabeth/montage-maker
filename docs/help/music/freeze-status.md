# Cached mix and frozen stems: when they go out of date

> **In development.** The rules on this page are built and tested, but the status is not shown in the app yet. It will appear on the Combined card and in the export report when Music Video export can use a cached mix or frozen stems. Until then the music always plays and exports **live**.

A Music Video project can play its music three ways:

- **Live link**: the music lanes are rendered as they play. Every edit is heard at once.
- **Cached mix**: one rendered file of the whole song, as heard on the master.
- **Frozen stems**: one rendered file per frozen track, standing in for that track inside the live mix.

A cached mix or a frozen stem is only used while it is **up to date**. As soon as something you can hear changes, it is marked **out of date** and the app plays that part live again (or renders it again). An out-of-date file is never played or exported.

## What makes a cached mix out of date

Any change you can hear on the master:

| Status text | Examples |
|---|---|
| tempo, time signature or sample rate changed | a new tempo, a 3/4 bar, a different project sample rate |
| an audio file changed or was relinked | the file's content changed, or it was relinked to a different file |
| clips or takes changed | moving, trimming, fading or changing the gain of a clip; a new comp |
| notes or the instrument changed | editing notes, choosing another instrument preset |
| effects changed | adding, removing, bypassing or adjusting an effect |
| levels or routing changed | fader, pan, mute, solo, sends, output, polarity, input trim |
| the master bus changed | master level or surround format |
| automation changed | any automation point |
| other project settings changed | a setting added by a newer version of the app |

These do **not** make it out of date: track names, colours, icons, notes and locks; markers and memory locations; loop and punch ranges; the key signature; moving the song against the video (the video offset is applied when the music meets the picture); relinking a file to a copy with the **same content**.

## What makes a frozen stem out of date

A frozen stem is the track **before its fader**. So the fader, pan, mute, solo, sends and output of the frozen track itself do **not** make it out of date: they are still applied live.

It goes out of date when the track's own sound changes (its clips, notes, instrument, effects, polarity or input trim, its automation, the tempo or the sample rate), or when a track that **feeds** it changes. For a group bus or an effect return, the feeding tracks are the tracks inside the group, the tracks that send to it and, for an instrument output, the instrument track. Changes to other tracks never affect it.

If the frozen track is deleted, its stem is not used.

## Related

- [Instruments](instruments.md): freezing an instrument track.
- [Music Video assists](../music-video/music-video-assists.md)
