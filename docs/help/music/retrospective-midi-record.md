# Capture MIDI (retrospective record)

Played something great while not recording? **Capture MIDI** turns the last phrase you played into a clip, so you never have to say "I wish I had pressed Record".

![Music Studio transport: the Capture MIDI button (arrow into a line) sits right after Record](images/capture-midi.png)

## How to use it

1. Choose your MIDI input in **Settings** (the same input you record with).
2. **Select** a MIDI or instrument track (or arm it for recording) and play. The app quietly remembers your recent notes and controller moves (sustain, pitch bend, mod wheel) for that track only. Nothing is recorded and nothing is saved.
3. Press **Capture MIDI**: the button with the arrow into a line, right after **Record** in the Music Studio transport. You can also search **Capture MIDI** in Ctrl K. The **last phrase** becomes a clip on the selected track. A phrase ends where you paused for more than about two seconds.
4. If the transport was playing, the clip lands **where you played it** in the song, following the tempo and tempo changes. If the transport was stopped, the clip starts at the playhead.
5. Capture is **one Undo step** ("Capture MIDI"). Notes still held when you press Capture end at that moment.

When the button is greyed out, hover it to see why: no MIDI or instrument track is selected, no MIDI input is chosen, the audio engine is not running yet, or nothing has been played since the history started.

## Privacy and limits

- The memory is **RAM only**. It is cleared when you lock the profile, open or close a project, or quit, and it is never written to disk unless you capture a phrase into a clip.
- Only armed or selected tracks keep a memory; deselecting a track forgets its history. Video-only projects never start it.
- It keeps up to about 8,000 messages or ten minutes per track, whichever comes first.
- A jump in time starts a fresh memory so a phrase never straddles it: pressing Play or Stop, moving the playhead, and a loop wrapping around. Notes played in the instant of such a jump may not be kept.
- System-exclusive messages are not remembered.
- Capturing never changes the memory, so you can capture the same phrase again (for example at another playhead position).
- Protected projects stay encrypted: the clip is ordinary project data and nothing is written as a plain temporary file.
