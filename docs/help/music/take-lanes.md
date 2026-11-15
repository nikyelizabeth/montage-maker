# Take lanes and comping

The **take lanes panel** under the arrangement follows the selected track. Its heading names that track (for example **Lead vocal takes** / **Harmony vocal takes**). When the track has no takes yet it shows "Record on this track to create takes." After you record, each take is listed as "Take 1 · start, length".

![Take lanes panel with a comp picked](images/take-lanes.png)

## Pick takes into a comp
1. Find the take you want in the track's list.
2. Press **Use** on it. That takes the whole range of that take into the comp. Using another take later paints over the part of the comp it covers.
3. The line under the lists shows how many comp regions and crossfades the comp has.

Each pick is one undo step, named **Set comp**. A pick that cannot be applied (unknown take, empty range, range outside the take, or a bad fade length) is refused with a message and changes nothing.

## Comp regions: change the take of one part
Once a comp exists, **Comp regions** lists each region ("Region 2 · Take 3 · 1.00–3.00 s") under the takes.
- **Next take** / **Previous take** change that region to the next or previous take of the lane that covers the whole region (it wraps around). Takes that do not cover the region are skipped.
- **Remove region** takes the region out of the comp. That part plays the track's own clips again (silence if there are none). Removing the last region clears the comp.
- With the keyboard: Tab to a region, **Down** / **Up** arrow change the take (focus stays on the region, so you can press them again), **Delete** removes the region and moves focus to the next region (or the previous one, or **Clear comp** when none is left).

Takes that are part of the comp are highlighted in the take list and marked "in comp".

![Comp regions with Next take, Previous take and Remove region](images/comp-regions.png)

Each change is one undo step (**Set comp**, or **Clear comp** when no region is left).

## Crossfades
**Crossfade (samples)** and **Curve** (Linear or Equal power) set the automatic crossfade at every point where the comp changes from one take to another. A length of 0 means no crossfade. They are enabled once the track has a comp.

## Save and reopen
Takes, lanes and comps are saved with the project and come back unchanged when you reopen it. Data from a newer version that this version does not know is kept.

## Playing and mixing a comp
A track that has a comp **plays its comp**: press Play on the transport as usual, and **File > Export > Mix as WAV…** renders the same comp. While a comp is set, the clips on that track are not played (they are kept in the project and play again if the track has no comp). The panel shows this note under the lists. At every take change the crossfade you set is applied; with 0 the takes are cut hard. A take whose audio file cannot be found is silent, like a missing clip. In a protected project the comp is played and rendered the same way, and the mix is saved encrypted.

## Vocal recording template
**New Music Project** offers **Vocal recording (3 tracks)**: **Lead vocal** and **Harmony vocal**, each with an empty take lane, plus **Backing track** (no take lane). It contains no audio. Comping happens on the Lead vocal track itself: record your takes there, pick them into a comp, and that track plays the comp. The take lanes notice appears once the first take is recorded.

## Pitch correction
Select an audio clip and open **Clip › Pitch correction**: choose a **Scale** (Chromatic, Major or Minor) and **Key**, then **Amount** (0–100 %) and **Retune speed** (100 snaps at once, 0 glides slowly and sounds natural; the field's tooltip says the same) and press **Apply pitch correction**. It renders new audio from the original (the original file is kept; undo brings the clip back) and uses the same processor as Stretch & pitch. **Remove correction** goes back. It works on one voice or instrument at a time (not chords or full mixes), leaves unvoiced and silent parts alone, and has no formant preservation, so there is no control for it (the group's tooltip repeats this limit). **Ctrl K** › **Pitch correction…** jumps to the Scale choice of the selected clip.

![Pitch correction group in the Clip Inspector](images/pitch-correction.png)

## Not available yet
Choosing a range inside a take for a pick (splitting a take into several picks) from the take list is not available; **Use** takes a whole take (change one part afterwards with the comp regions). Harmonies, de-essing, dialogue cleanup, breath detection and note-level vocal editing are planned.

## Clear comp
Press **Clear comp** to remove the track's comp so the track plays its own clips again. It is one undo step, named **Clear comp**. The takes stay in the lanes, so you can build a new comp. The button is enabled only while the track has a comp.

Related: [Recording](recording.md), [Music basics](basics.md).
