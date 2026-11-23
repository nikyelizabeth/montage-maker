# Mix assistant

The **Mix assistant** suggests a fader level for each track so its loudest material leaves headroom for a chosen target, an EQ cut on the supporting track where two tracks compete in the same frequency band, and a master level. Nothing changes until you press **Apply suggestions**, which is one Undo step.

Open **Mixer › Tools** and scroll to **Mix assistant** (or search **Mix assistant** with Ctrl K).

No screenshot yet: the in-app harness is paused for this build.

## Steps

1. Pick a **Target**: Neutral, Speech, Music or Loud. The line under it shows the peak and average levels that target aims for.
2. Read the suggestions. Each line reads *kind · track: from → to dB*, for example **Level · Audio 1: 0.0 → −4.0 dB**. Its **i** button explains why. Untick a suggestion you do not want.
3. **Apply suggestions**, then play. The confirmation and **Undo suggestions** appear right under the Target line. **Undo suggestions** (or **Ctrl+Z**) takes the whole step back.

## When there is nothing to suggest

- **"Suggestions need track level analysis, which this build cannot run yet."** The assistant works from level analysis held in memory, and this build does not yet produce that analysis for your clips. The box has no buttons until there is something to apply.
- **"… already within the … target: no change suggested."** Every analysed track already fits the target.

## Privacy and limits

- Everything stays on this computer: no audio or analysis is sent anywhere, and the analysis is never saved to the project, the disk or a cache.
- The suggestions are starting points from measurements, not a finished mix. Trust your ears.
- Music Studio is behind the development `musicStudio` flag.
