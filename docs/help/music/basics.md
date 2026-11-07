# Start an audio song

Music Studio opens the audio arrangement, transport and basic mixer in the same project container as video. Switching Studio changes your view; it does not convert the project or erase its other content.

## Use it

1. Choose **New Music Project** from Home or File and create the starter song.
2. Choose **Add audio…** and select an audio file, or drop supported audio from the Library. Ordinary added files are referenced; keep the original in place.
3. Play with the transport. Select and drag an audio clip to move it; drag its edge to trim. Use Snap and the Bars/Seconds ruler to position it. Each completed edit can be undone.
4. Use audio-track gain, pan, mute/solo and Master gain for the basic mix. Save the project before closing, then reopen it to check the same clips and sources.
5. Route in the mixer (stereo): under a strip, **Output** sends it to Master, a group or a return. **Add group** and **Add return** create a group (several tracks share one fader) or an effects return. **Add send…** feeds a return at its own level, Pre- or Post-fader (× removes it). **Ø** inverts polarity. Each change is one Undo step, and a change that would make a loop is refused with a message. Playback and WAV export use the same routing.

![Mixer with a group, a return, an output choice, a send and polarity](images/mixer-routing.png)

## Shortcuts

With Music Studio focused: **Space** play/stop, **Left/Right** move one beat, **L** toggle loop. **Delete** removes selected clips from the arrangement, leaving source files intact. Standard Undo/Redo follows the app's shortcut list; typing in a text field keeps its text-edit keys.

## Limits and troubleshooting

This is an audio workflow. MIDI port setup exists in development, MIDI tracks play and export through the built-in instrument ([details](instruments.md)), but durable MIDI recording is unfinished. Insert effects, comp selection, reverse/consolidate/bounce of audio clips (instrument tracks can be frozen or bounced, see [details](instruments.md#freeze-track-and-bounce-to-audio)), protected-take arrangement placement and complete Combined export remain unavailable. Saved unsupported settings are kept and can block export instead of being silently ignored.

No sound: check output device setup, clip/source availability, mute/solo and Master gain. A missing source should be relinked or restored; do not delete the project. Unsupported/newer music data stays read-only/preserved. Windows has the recorded checks; other platforms and physical hardware combinations are not implied tested.

## Interface levels and evidence

Quick/Standard/Pro across every studio is planned, not three fully shipped music modes. Work in the controls currently shown; switching views must not discard hidden settings. Current development harness creates a real starter project at1280x800; image below is fixture-only.

![Real Music Studio starter project](images/music-overview.png)

Related: [Devices](devices.md), [Recording](recording.md), [WAV export](export-wav.md). Full creator journey status is in J1; this page is not a claim that mastering/artwork/music-video stages are complete.
