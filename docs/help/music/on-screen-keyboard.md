# On-screen keyboard

Play and record notes with the mouse, touch or your computer keyboard. Notes go to the armed MIDI track exactly like a hardware keyboard. The keyboard needs a music track: in a video-only project it is not started and the audio engine stays off.

## Use it

1. In Music Studio, open the **Keyboard** tab in the lower panel (**Keys**, **Pads** or **Chords**), or press the keyboard button in the transport bar for a floating pop-up.
2. Press keys to play. Pick the octave with **Oct −/+** or by clicking the range bar, and set velocity with the slider or **Fixed** mode.
3. To record, select a MIDI track, press **Record MIDI**, then play. The **REC** badge shows while recording; **MIDI in** lights when a hardware controller is connected, and its held notes light the same on-screen keys.
4. **Hold** keeps notes sounding until released again, **Latch** keeps a pressed key down until you press it again. **Computer keys** turns the typing keyboard into a piano.
5. The **Pitch** wheel springs back to centre when released. The **Mod** wheel (CC 1) stays where you leave it.
6. **Scale** can be Off, Dim (out-of-scale keys are dimmed) or Snap (notes move to the nearest scale note). The chord name of the held notes is shown beside the keys.

## Pop-up keyboard

The transport keyboard button opens a pop-up in sizes **S**, **M** and **L**. Drag it by its title bar; it stays inside the window. **Dock below** moves it into the lower panel's Keyboard tab; the close button hides it. Click **?** for shortcuts.

![Keys tab in the lower panel](images/on-screen-keyboard-keys-tab.png)

![Pop-up keyboard from the transport button](images/on-screen-keyboard-popup.png)

## Limits and troubleshooting

- No sound or recording with no music track: add a MIDI or instrument track first.
- Switching windows or losing focus releases all held keys, so no note stays stuck.
- Only note on/off, pitch bend and mod wheel (CC 1) are sent from the screen; other controllers need hardware.
- Hardware light-up was checked in the development harness with simulated input; a physical controller has not been tried.

## Evidence

Development 1.6.8 harness check `ux-screen-keyboard-record`: a note sent from the on-screen path is recorded as a new clip on an armed MIDI track, and blur leaves no lit key.

Related: [Recording](recording.md), [Piano roll](piano-roll.md), [Device setup](devices.md).
