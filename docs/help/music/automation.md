# Automation modes, recording and plugin lanes

![The mixer strip and the track header show the same automation mode (Touch on Audio 1), with a plugin Dry/wet lane under the track, at 1366 x 768](images/automation-modes.png)

Every track strip and the Master strip has an **automation mode** button. The mixer strip shows it under the dB value; the track header in the arrangement shows the same button next to the track name. Both show and change the same setting, and **Ctrl K › Automation mode** steps the selected track through the modes (Read, Touch, Latch, Write, Trim, Off).

## The modes

![The automation mode menu: the current mode (Read) has a check mark and keyboard focus](images/automation-mode-menu.png)

The menu marks the current mode with a check mark and opens on it, so Enter keeps it and the arrow keys move to the others. Each lane line is drawn in its track's colour; a strip in **Off** draws its lanes grey.

- **Read** (the default): the lanes play.
- **Touch**: while the song plays, moving a control writes its value into the lane; when you let go, the lane takes over again.
- **Latch**: like Touch, but after you let go the last value keeps being written until you stop.
- **Write**: while the song plays, a control you move writes over the lane until you stop.
- **Trim**: nothing is written. The fader still sets the strip's level, and a volume lane adds its dB to that level, so moving the fader raises or lowers the whole lane.
- **Off**: the strip's lanes are ignored; the strip plays its own settings. Mix as WAV renders it the same way. The lanes stay in the project.

The mode is a view setting of this project on this computer (like the track heights); it is not saved inside the project file. An unsaved project forgets it when it is closed.

## Recording a move

1. Set the strip to **Touch**, **Latch** or **Write**.
2. Press Play.
3. Move the fader, the pan knob, or a plugin's **Dry/wet** slider in the Plugins dialog.
4. Let go (Touch) or stop the song (Latch, Write).

Each move becomes **one Undo step** (for example "Record volume automation (touch)"). A recorded move replaces the lane's points inside the time it covered; points before and after it stay. If the track had no lane for that control yet, the move creates it. Jump back with a [memory location](memory-locations.md) (Recall) to compare before and after a write pass.

![Mixer strip automation mode set to Write](images/automation-write-mode.png)

What you should know:

- The **fader** records a volume lane in dB **added to the fader**: the fader's own level does not change, and the lane holds how far you moved it.
- While you move a control, the lane is set aside and the control's value plays instead. The sound follows after a short pause in the movement (about 0.2 s).
- The **Dry/wet** slider keeps showing the plugin's own setting while it records; the lane shows the recorded move afterwards.
- With the song stopped, or in Read, Trim or Off, the controls change the strip's settings as before.
- A locked strip records no fader or pan moves (the lock does not cover plugins).

## Plugin lanes

Open a track's **Plugins** dialog, then the plugin's **⋯** menu:

- **Automate dry/wet** (an instrument plugin: **Automate level**) adds the lane under the track, starting at the playhead with the plugin's current value. Once the lane exists, the entry shows a check mark and choosing it again changes nothing.
- Lanes for single plugin parameters play when a project has them (see [What you hear](view-modes.md#automation-lane)); choosing a parameter from this menu needs the plugin's parameter list, which the Plugins dialog does not show yet.

Edit the new lane like any other: double-click to add points, drag them, right-click for easing ([automation lane](view-modes.md#automation-lane)).

**Missing plugin.** When a lane's plugin is removed, cannot be read or is not installed, the lane stays in the project and is not played. Its header shows **⚠ Not played** (point at it for the reason, for example "Missing plugin: …") and its line is drawn grey and dashed. Relink or install the plugin and it plays again.

![A Dry/wet lane whose plugin slot was removed: the header says Not played and the line is dashed](images/automation-not-played.png)
