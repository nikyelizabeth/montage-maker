# Modulation: LFOs, envelopes, step sequences, MIDI sources and audio followers

A modulator moves a parameter for you over time. You can make a volume tremolo, a filter sweep that follows the tempo, a rhythmic gate, or an effect that opens up with each note. One modulator can move several parameters, and one parameter can be moved by several modulators.

![The Modulation dialog in the Light theme: an LFO named LFO 1 (Square, free rate 1.0 Hz, phase 0 %) that moves Left · Volume with a depth of 10 %.](images/modulation.png)

## Open Modulation

Click **Modulation…** under the mixer, or press **Ctrl K** and run **Modulation…**.

## Add a modulator

1. Choose a **Type** and click **Add modulator**.
2. Under **Modulate**, choose a parameter: a track's **Volume** or **Pan**, the master **Volume**, a parameter of a built-in effect, or the **Dry/wet** of a built-in effect or plugin, or a plugin parameter.
3. Set **Depth**. At 100 %, the modulator can move the parameter across its whole range. A negative depth moves it the other way.

| Type | What it does |
| --- | --- |
| **LFO** | Repeats a **Shape** (Sine, Triangle, Square, Ramp up, Ramp down). **Rate**: **Follows tempo** repeats every 1/16 note to 8 bars, so it follows tempo changes. **Free (Hz)** repeats at a fixed speed. **Phase** moves where the cycle starts. |
| **Envelope** | Rises and falls each time it is triggered: **Attack**, **Decay**, **Sustain** and **Release**. **Trigger**: every 1/16 note to 8 bars, or the notes on a MIDI track. A new trigger starts again from the current level, so it does not click. |
| **Step sequence** | Plays 4, 8 or 16 values in turn, one per **Step length**, in time with the song. |
| **MIDI source** | Follows the MIDI on a track: **Note velocity**, a **Controller (CC)**, **Pitch bend**, **Channel pressure** or **Key pressure (MPE)**. The value stays until the next event. |
| **Audio follower** | Follows how loud another track is (**Listens to**). **Attack** sets how fast it rises when the track gets louder, **Release** how fast it falls back. It moves a track's **Volume** or **Pan**, a built-in effect's **Dry/wet** or ranged parameter, or the **Master** volume and master effects. For example, to make a pad duck under the kick drum, let it listen to the kick and move the pad's volume with a negative depth; to open a filter with the drums, move the filter's **Frequency** with a positive depth. |

![The Modulation dialog in the Light theme with an audio follower named Follower 1: it listens to Kick (Attack 10 ms, Release 200 ms) and moves Pad · Volume with a depth of -50 %. Below it, Follower 2 listens to Later vocal; a boxed notice under its Pad · Pan row says it can only listen to a track that plays before the one it moves.](images/modulation-follower.png)

| Control | What it does |
| --- | --- |
| **On** | Turns the modulator off and on. When it is off, the parameters follow their automation again, exactly as before. |
| **Bipolar** | On: the modulator moves the parameter both up and down from where it is. Off: it only moves the parameter upwards (or downwards when the depth is negative). |
| **Response** | **Linear**, **Exponential** (gentle at first, then strong) or **Logarithmic** (strong at first, then gentle). |
| **Base** (plugin parameters) | Where the plugin parameter sits when it has no automation lane. The modulator moves it around this point. |
| **Remove** (beside a parameter) | Stops the modulator moving that parameter. |
| **Remove modulator** | Removes the whole modulator. Its parameters follow their automation again. |

Each change is one Undo step. A slider drag is also one step.

## How modulation works with automation

Automation sets where a parameter sits. Modulation moves the parameter around that point:

- If the parameter has an automation lane, the modulator moves it around the lane's value.
- Without a lane, it moves it around the parameter's own value: the fader position, the track pan, the effect's setting, or the dry/wet of the effect or plugin.
- When several modulators move the same parameter, their movements add up. The result never goes past the ends of the parameter's range.

Playback and export use the same values, so what you hear is what you export.

In the arrangement, a modulated parameter's automation lane shows a **Modulated by** chip with the modulator's name, and a dashed line drawn over the lane: that is what plays. The dashed line cannot be edited; edit the lane's points as usual, or change the modulator in **Modulation**.

![The arrangement with two tracks. The Left track's Pan lane has a "Modulated by Wobble" chip and a dashed square wave over its line; the Right track's Pan lane has neither.](images/modulation-overlay.png)

## Limits

- An audio follower moves a track's **Volume** or **Pan**, a built-in effect's **Dry/wet** or a parameter with a range (for example a filter **Frequency**), and the **Master** volume or a master effect. It does not move plugin parameters or switch settings (such as a detector mode); those are not offered.
- On an effect parameter it moves in steps of about 1 millisecond, and the effect's dry/wet glides on its own, so nothing clicks.
- It listens to a track that plays **before** the one it moves in the mix: put the source track above it (or follow a track that feeds its bus). Every track plays before the master, so any track can move the master. **Modulate** offers only the parameters it can move: not its own source track, and not tracks that play before the source. A follower set up earlier that breaks this rule keeps its row, with a notice that says why it does not play.
- It hears what you hear from the source: after its fader, so a muted source does not move anything. A level from -60 dB up to 0 dB moves the parameter from none to the full depth.
- It reacts within about 1 millisecond (and the fader glides over about 5 milliseconds, so it never clicks). Playback and export give the same result.
- An exported stem that leaves the source track out still moves as in the full mix: the source plays silently for the follower and adds nothing to the stem file.
- A plugin parameter appears under **Modulate** once it has an automation lane on that plugin (it is shown as **Parameter** and a number until the plugin's parameter names are available). The full list of a plugin's parameters by name is not shown yet.
- Modulation follows the song up to its end (the last clip, note, loop or automation point) plus 2 seconds. After that, the last value holds.
- Fast modulation on a long song is smoothed to fit the engine's point budget. If the budget runs out, a target shows **Too much modulation** and is not modulated.
- Built-in effect parameters with a frequency or time scale (for example a filter frequency) move in small steps of a few milliseconds.
- Modulation commands are not yet available through the automation API.

Keyboard: **Tab** moves through the controls. **Arrow keys** move a slider (hold **Shift** for bigger steps). **Esc** closes the dialog.

See also: [automation](automation.md), [effects](effects.md), [VCA groups and macros](mixer-vca.md).
