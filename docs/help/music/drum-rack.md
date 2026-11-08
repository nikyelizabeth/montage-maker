# Drum rack (step editor)

Program drum patterns on a grid of steps in the development Music Studio. Each step can be on or off, with its own velocity, ratchet (1 to 4 evenly spaced hits) and probability (0, 25, 50, 75 or 100 percent). **Pattern playback is not available yet.** A pattern plays only after you convert it to a MIDI clip on a drum track; that clip plays through the built-in instrument like any other MIDI clip (see [Hear and export MIDI](instruments.md)).

## Use it

1. Open Music Studio and scroll to the lower panel. Choose the **Drum rack** tab. If the project has no drum track, choose **Add drum track**. It creates a data track; it has no audio.
2. Choose **New drum pattern**. A new pattern has 16 steps (sixteenth notes). **Pattern** lists the patterns in the project.
3. Choose **Add kick**, **Add snare** or **Add closed hat** to add a row. Each row starts with every step off.
4. Click a step to switch it on, or select it and press Space. Each change is one Undo step named for the change, such as **Toggle drum step** or **Set drum step ratchet**.
5. Set a step's ratchet, probability and velocity with the **Ratchet**, **Probability** and **Velocity** lists below the grid. They apply to the selected step, the one named under the lists.
6. Choose **Convert to MIDI clip**. The pattern becomes one clip of one cycle on the drum track, placed at the end of that track's existing clips. It is one Undo step. The clip is now the source of truth: changing the pattern afterwards does not change the clip, and a second conversion makes a second clip.
7. Press Play in the transport. The clip plays with the other MIDI clips. Save the project normally; the drum patterns and the converted clip are stored in the project.

![Drum rack with a kick step set to ratchet 3](images/drum-rack.png)

## Keyboard

While the step grid has focus: arrows move the step cursor; Home and End go to the first and last step of the row; Space switches the step on or off; Shift+Up and Shift+Down change its velocity by 8 (kept between 1 and 127); R cycles the ratchet 1, 2, 3, 4; P cycles the probability 0, 25, 50, 75, 100. Ctrl/Cmd keys stay with Undo and Redo. Space in the grid does not start playback.

## Probability and repeats

Probability is decided per row, step and cycle from a fixed seed, so the same pattern always gives the same hits when it is converted again with the same cycle. The seed is **0** for every project, and you cannot change it yet. Ratchets split one step into equal hits; a ratchet of 3 on a sixteenth step gives three hits about 40 ticks apart.

## Limits

A pattern has up to 64 steps and 32 rows; a project has up to 32 patterns. Ratchet is 1 to 4, velocity 1 to 127, probability 0 to 100 percent. Each row keeps the pitch of its kit (kick 36, snare 38, closed hat 42), and the converted notes use MIDI channel 10. Converting a pattern with no hits is refused. The **Repeat** choice (1x to 16x) next to **Convert to MIDI clip** puts that many consecutive cycles in one clip. **Consolidate clips** merges touching clips made from the same pattern into one (one Undo step). Reading a MIDI clip back onto a pattern exists as an engine command only (steps on and velocity; probability and ratchet are not recovered, off-grid notes are refused) and has no button yet; edit the clip in the [piano roll](piano-roll.md).

## Moving a clip in the arrangement

A converted drum clip (and any MIDI clip) can be dragged left or right on its track in the arrangement. It snaps to the grid, keeps its notes and its link to the pattern, and one drag is one Undo step named **Move MIDI clip**. The position is stored in ticks, so changing the tempo does not shift it against the bars. Drag up or down to put the clip on another track of the same kind: a drum clip only lands on a drum track, a plain MIDI clip only on a MIDI track, and any other lane refuses the move with a message and the clip stays. Hold **Alt** while dragging to leave the original and drop a copy (notes and pattern link included; the pattern itself is not changed); that is one Undo step named **Duplicate MIDI clip**. A move that would end past the project length is refused with a message.

## Not available yet

- Hearing a pattern directly without converting it, and a loop or live playback of the pattern.
- A way to change the project seed for probability.
- Export of a pattern on its own (export the mix or the converted clip instead).

## Interface levels and evidence

This is a development feature behind the Music Studio flag; it is not a released feature. Windows app-harness evidence covers toggling a step, setting ratchet 3 with R, saving, reopening with the values intact, and playing a converted clip through the built-in instrument with the clock passing the clip end and no instrument notice. The playback check ran on the null clock, not a physical audio output, and the engine's own event counter is not visible to the harness.

Related: [Music basics](basics.md), [Piano roll](piano-roll.md), [Hear and export MIDI](instruments.md).
