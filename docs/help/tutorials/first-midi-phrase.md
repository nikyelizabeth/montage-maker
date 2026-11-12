# Save a first MIDI phrase

This is a data-composition exercise in the development Music Studio. It does not complete recording or mixing a song. Press Play to hear the phrase through the built-in instrument (see [Hear and export MIDI](../music/instruments.md)).

1. Create a Music project. Scroll to **Piano roll** and choose **New MIDI clip**.
2. Choose **Add note**. Focus the note grid, press Right twice and Up once. The note is now pitch61 at tick240.
3. Press Shift+Right to lengthen it. Select the **MIDI notes** category in the Inspector and set **Velocity** to77.
4. Choose **Add note** for another middle C. Use Ctrl/Cmd-click or the **Note list** checkboxes to select both notes. Changing velocity applies to both; moving them preserves their spacing. Try Undo once, then Redo.
5. Save. Close the app and reopen the project. Verify note count, positions and velocities. For a protected exercise, use **Edit > Security > Protect with password…**, retain its recovery key, save, close and reopen with that password. Existing plain copies remain plain.
   To add controller preparation, expand **Controller lane and event list**, choose CC number1, and add a value at tick120 with channel1/value80. Add sustain on CC64 at tick240 with value127. Apply each event, try shared Undo/Redo from a button, then save/reopen and verify both values. The built-in instrument responds to CC1, 7, 11 and 64 (others are refused when you play or export). See [controller help](../music/controllers.md) for SysEx payload rules and the real harness image.
   Optional: pick a sound with **Instrument**, then try **Bounce to audio** (adds an audio track with the rendered phrase) or **Freeze track** (same, and mutes the instrument). Undo reverses either in one step. See [Freeze and Bounce](../music/instruments.md#freeze-track-and-bounce-to-audio).
6. Continue editing data, or remove the MIDI clips and then their empty MIDI track to return to a project containing only supported audio. Each removal is undoable. Mix as WAV includes the MIDI through the built-in instrument; MIDI recording remains unavailable.

This subflow supports J1 composition preparation; the complete musician journey remains partial. See [piano-roll help and real harness screenshot](../music/piano-roll.md). The harness uses fixture-only projects and verifies both plain and protected reopen. Current modes share the same editor; full three-level UI is planned. Windows tested; other platforms and screen-reader sessions are unverified.
