# Edit MIDI controller data

Save controller and SysEx payload data alongside your MIDI notes. This development editor does **not** send MIDI, play instruments, record input or render controller effects to sound.

## Use it

1. In Music Studio, open or create a MIDI clip in the piano roll. Expand **Controller lane and event list**. Its summary shows the number of saved events even when collapsed.
2. Choose a lane type and channel. CC number1 is modulation,11 is expression and64 is sustain; other CC numbers0–127 are available. Polyphonic pressure uses a note number. Pitch bend uses0–16383, with8192 at centre; pressure and program values use0–127. Program numbering here starts at0.
3. Choose **New event**, enter its local tick/channel/value, then **Apply event**. For a quick lane value, double-click empty lane space; it snaps to the piano roll's120-tick grid. The lane follows the piano roll's horizontal scroll and zoom. It displays discrete points, not an interpolated audio curve.
4. Use **Edit event** in the paged list to change exact values, then Apply. An existing event's type stays fixed; create a separate event for a different type. **Delete selected event** removes just that event. Each accepted action has one shared Undo step.
5. For SysEx, choose **SysEx7 payload (data only)** in a new event. Type two hex digits per payload byte, separated by spaces, for example `7d 01 00 7f`. Do not include F0/F7 framing or other status bytes. Existing SysEx bytes are visible in the edit form; the list shows their byte count. The maximum is4096payload bytes/event.
6. Save, close and reopen the project. Existing project-password protection covers the controller data and unknown metadata too. Earlier plain copies/backups remain plain. Locking a protected project closes its controller editor until explicitly unlocked.

## Shortcuts and keyboard use

Use Tab, native buttons and the event form for keyboard editing; no dedicated controller shortcut is registered. Enter applies a valid form; **Cancel event edit** abandons its draft. Text fields keep text editing/undo. Focus a button or the grid before using the app's shared Undo/Redo to reverse an event action.

## Limits and troubleshooting

The list shows32events/page, sorted by local tick. Equal ticks keep their saved ordering. A dense lane draws at most1024visible points and explains the limit; every event remains saved and reachable through the list. Coincident points can overlap, so select them in the list.

If another edit changes the clip while a form is open, the form keeps its draft but refuses Apply. Cancel and reselect the current event to avoid overwriting newer work. Out-of-range numbers, malformed/framed SysEx and oversized payloads refuse without truncation. Unsupported future message types keep the music read-only; use an app version that understands them. Do not delete unknown messages to dismiss the notice.

This is MIDI1 data editing, without universal device support, native SysEx input/output, MIDI2, MPE, controller playback or recording. Connecting a port does not enable these features. Full Quick/Standard/Pro behavior is planned; current modes share this editor and keep saved data.

## Controller mapping

Map a hardware controller to the mixer and transport: open the Mixer, expand **Tools: recorder, metronome, tuner** and choose **Controller mapping…**. Each row is one target: Play, Stop, Record, Loop, and the volume and pan of every track. Choose **Learn**, then move a knob or press a key on the controller; the first usable message is bound. **Unbind** removes one binding and **Clear all** removes every binding. If a message or target is already bound, the dialog says so and nothing changes.

- Supported messages: control change (CC) and note-on. Transport targets accept either; volume and pan need a CC. A transport press is a note-on or a CC value of 64 or more.
- Not supported: SysEx, pitch bend, aftertouch, program change, note-off and per-note (MPE) mapping. MIDI Clock and MTC sync are not included yet (planned).
- Not yet available: Record from a controller (the recording stop path is outside the mapping), plugin-parameter targets and send-level targets.
- The mapping belongs to your profile, not the project: it is not saved in project files or shared with a project you send. While a MIDI recording take is running, mapped control pauses so the take keeps the input.
- A mapped fader or pan move is one undo step per sweep and goes through the same command as dragging the control.

## Evidence

Windows development1.6.7 app-harness checks cover controller ranges, channel filtering, SysEx bytes, Undo/Redo, stale-form refusal, dense paging/drawing, unknown/future data and plain/protected reopen. Physical devices and sound output are not implied tested; screen-reader and other-platform verification remains outstanding.

![Real development controller lane and event list](images/midi-controllers.png)

Related: [Piano roll](piano-roll.md), [MIDI phrase tutorial](../tutorials/first-midi-phrase.md), [Device setup](devices.md).
