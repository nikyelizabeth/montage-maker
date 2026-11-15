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

Map a hardware controller to the mixer and transport: press Ctrl+K and type "controller", or open the Mixer, expand **Tools: recorder, monitoring, metronome, tuner** and choose **Controller mapping…**. Each row is one target: Play, Stop, Loop, and the volume and pan of every track, with its current binding (for example "Note 36, channel 1") or "Not bound" in the middle column. Choose **Learn**, then move a knob or press a key on the controller; the row is highlighted and keyboard focus moves to its **Cancel** until the first usable message is bound (screen readers hear "Learning …"). **Unbind** removes one binding. **Clear all…** asks first, then removes every binding of your profile; **Cancel** (selected by default) keeps them. If a message or target is already bound, the dialog says so and nothing changes. The **?** button in the dialog header gives a short reminder.

![Controller mapping dialog with a bound Play row and the extra groups](images/controller-mapping.png)

- Supported messages: control change (CC) and note-on. Transport targets accept either; volume and pan need a CC. A transport press is a note-on, or a CC value crossing up to 64 or more (a knob held or swept above 64 fires once; it must drop below 64 to fire again). Pan is centred at CC 64.
- Bindings for a track that is not in the open project are listed under **Tracks not in this project**, with an **Unbind** button; they are never deleted automatically.
- Not supported: SysEx, pitch bend, aftertouch, program change, note-off and per-note (MPE) mapping. MIDI Clock and MTC sync are not included yet (planned).
- Not yet available: Record from a controller (it has no row; an older Record binding stays listed as "Not available yet"), locate/jump, plugin-parameter targets and send-level targets.
- The mapping belongs to your profile, not the project: it is not saved in project files or shared with a project you send. While a MIDI recording take is running, mapped control pauses so the take keeps the input.
- A mapped fader or pan move is one undo step per sweep and goes through the same command as dragging the control.
- The dialog **?** button opens a short reminder and **Open Help: Controller mapping**, which opens in-app Help on Guides › Music, mixer and EQ › Controller mapping (this page is the full offline reference).
- If the Mixer panel is hidden, Ctrl K still lists **Controller mapping…** but marks it unavailable with “Open the Mixer first” (Enter does nothing).

## MIDI Clock and MTC chase (not yet in the app)

The sync logic is built and unit tested, but it is not connected to a MIDI port or shown in the app yet, so nothing here changes what you hear. How it will chase, as implemented in `src/shared/music/midiSync.ts`:

- Clock follower: 24 pulses per quarter note. Tempo is a trimmed average of the last 24 pulses, so a late packet or a lost pulse does not jerk the tempo, and a real tempo change is followed within about one beat. Start goes to the beginning, Song Position Pointer jumps to the position (16th notes), Continue resumes, Stop freezes; pulses that arrive while stopped are ignored. A cable that stalls does not run the position away.
- Clock leader: sends the same messages, and a tempo change keeps the pulse phase continuous.
- MTC follower: reads quarter-frame messages (24, 25, 29.97 drop-frame and 30 fps) and full-frame locate messages. A broken sequence is thrown away rather than guessed; lock is lost after a quarter second of silence and the position then stays where it was.
- Sync is off until you turn it on.

## Evidence

Windows development1.6.7 app-harness checks cover controller ranges, channel filtering, SysEx bytes, Undo/Redo, stale-form refusal, dense paging/drawing, unknown/future data and plain/protected reopen. Physical devices and sound output are not implied tested; screen-reader and other-platform verification remains outstanding.

![Real development controller lane and event list](images/midi-controllers.png)

Related: [Piano roll](piano-roll.md), [MIDI phrase tutorial](../tutorials/first-midi-phrase.md), [Device setup](devices.md).
