# Mixer: VCA groups, Spill and macros

A VCA is a control strip that moves the level of several tracks together without mixing their audio into a bus. Each track keeps its own fader; the VCA adds its level on top. A macro is one slider that fades several strips together.

![The docked mixer in the Light theme: tracks Left and Right, then the dashed VCA 1 strip with its fader at 0.0 dB, M and S, Spill and the VCA settings button, then Master.](images/mixer-vca.png)

## Add a VCA

1. Select the strips the VCA should control, or select none and add members afterwards from **⋯ Members**.
2. Click **Add VCA** under the mixer, or press **Ctrl K** and run **Add VCA**.

The VCA strip appears after the track strips, with a dashed edge so you can tell it apart from audio strips.

| Control | What it does |
| --- | --- |
| **Fader** | Moves every member by the same number of dB. Their own faders stay where they are. A drag is one Undo step. |
| **M** / **S** | Mutes or solos every member. |
| **Spill** | Shows only the tracks this VCA controls. **Show all** or **Esc** shows every strip again. Hidden tracks keep playing. |
| **⋯ Members** | Tick the tracks the VCA controls. A track can be in more than one VCA. |
| **⋯ Controlled by** | Nests this VCA under another one. The outer VCA moves everything the inner one controls (up to 4 levels). |
| **⋯ Passes on** | Choose whether the VCA passes on its **Level**, **Mute** and **Solo**. |
| **⋯ Fold to faders** | Writes the VCA level into each member's own fader and sets the VCA back to 0 dB. The mix does not change. When there is nothing to fold (the VCA is at 0 dB, passes no level, or a member strip is locked), the button is greyed and says **Nothing to fold**. |
| **⋯ Remove VCA** | Removes the VCA. Its members go back to their own faders, and its child VCAs move up one level. |

## VCA automation

A VCA can have a volume lane, like a track. During playback and export, the lane is added to each member's own volume lane. Removing the VCA removes its lane in the same Undo step.

## Macros

1. Select one or more strips.
2. Click **Add macro**, or press **Ctrl K** and run **Add mixer macro**.

A new macro starts at 100 % with the strips at their current levels. Moving it down fades them together, by up to 24 dB at 0 %. Each move is one Undo step. If a target strip is locked, the move is refused, so a macro never changes only some of its strips. **Remove** deletes the macro; the levels it set stay as they are.

## Limits

- You cannot edit macro target ranges in the app yet. A new macro fades the selected faders by up to 24 dB.
- Bounce and Freeze render a track before its VCAs, in the same way they ignore the track's fader.
- VCA and macro commands are not yet available through the automation API.

Keyboard: **Tab** reaches the VCA fader, M, S, Spill and the settings button. **Arrow keys** move the fader (hold **Shift** for bigger steps). **Enter** on **⋯** opens the settings, **Esc** closes them and puts you back on **⋯**. **Esc** also ends Spill.

In a short docked mixer (for example with Activity open on a small screen), the VCA fader gets shorter so the dB value, M, S, Spill and **⋯** stay in view.

See also: [mixer basics](basics.md), [effects](effects.md).
