# Automation follows clips and write to selection

Keep automation with the clips you move, or write values across a selected range. Both are experimental: turn them on under Settings → Labs (private-dev builds). They stay off by default until the 1.6.14 release ships them.

## Automation follows clips

![Automation follows clips switch in the Track inspector](images/automation-follow-and-selection.png)

1. Enable **Automation follows clips** in Settings → Labs.
2. Select an audio track and open its Track Inspector (or search **Automation follows clips…** in Ctrl K).
3. Leave **Automation follows clips** on (the default). Moving or duplicating a clip also moves or copies the automation points under it on that track.
4. Turn the switch off when you want clips to move without taking their automation with them.

Each move or duplicate that carries automation is **one undo step**. Cross-track moves relocate the points onto the destination track. Protected projects stay encrypted: this is project data only.

## Write automation to a selection

1. Enable **Write automation to selection** in Settings → Labs.
2. Set the range: enable the **loop**, or select an audio clip (the clip’s span is used when the loop is off).
3. Select the track and open **Write to selection** in the Track Inspector (or search **Write automation to selection…** in Ctrl K).
4. Choose an action:
   - **Write current values** — volume and pan as flat holds across the range.
   - **Snapshot parameters** — every current parameter of the track (including existing lanes) written flat across the range.
   - **Relative-write volume** — add a dB offset to the volume lane across the range (creates the lane when needed).

Each action is **one undo step**. Live playback and Mix as WAV read the same automation curves. The curve outside the range is kept: Mirage adds a point just before and just after the range that holds the value playing there.

## Shortcuts

No dedicated global shortcuts. Use the Track Inspector or Ctrl K when Labs is on.

## Limits

- Follow applies to audio clip move/duplicate and MIDI clip move/duplicate on the arrangement. Clips moved together by the same amount on one track move their automation together, so points on a shared clip edge keep their values.
- Write to selection uses the loop when it is enabled; otherwise the selected clip’s time span.
- Relative-write currently targets the volume lane of the selected track.
