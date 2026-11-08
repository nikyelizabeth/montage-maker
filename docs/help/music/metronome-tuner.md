# Metronome, count-in and tuner

Both tools live in the Music Studio **Mixer**, below the input list. They are off until you turn them on.

## Metronome

1. Open the Mixer and find **Metronome**. Turn on **Click while playing** (or press **C** in Music Studio).
2. Choose **Clicks per beat** (beats only, eighths, triplets or sixteenths). Leave **Accent the first beat of each bar** on to hear the bar line.
3. Use **Click volume** to balance the click against the music.

![Actual Metronome panel in the Mixer](images/metronome-panel.png)

The clicks follow the song's tempo and time signature, including tempo changes. They play only while you listen: a mix export never contains them. The clicks are planned for the first ten minutes of the song.

## Count-in before recording

Pick **Count-in before recording** (1, 2, 4 or 8 beats). When you choose **Record**, the clicks play before the playhead and recording starts exactly at the playhead. The count-in is never recorded. The count-in works even when **Click while playing** is off.

## Tuner

1. Open an input in [device setup](devices.md), then choose **Turn tuner on** in the Mixer (or press **Ctrl+Alt+U**).
2. Play one note on input 1. The panel shows the nearest note, how many cents sharp or flat it is, and whether to tune up or down.
3. Choose **Turn tuner off** when you are done. It also stops when you leave Music Studio.

The tuner listens to input 1 only while it is on. The sound is not played back, so it cannot cause feedback, and it is not saved. It reads notes between about 50 and 1600 Hz against A = 440 Hz; silence or noise shows "No note heard".

## Limits

These settings belong to the window and are not saved in the project. The metronome clicks use the main output, not a separate output. A recording started with a count-in needs working input; see [Record audio](recording.md).
