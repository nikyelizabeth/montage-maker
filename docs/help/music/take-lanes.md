# Take lanes and comping

When a track has recorded takes (for example one per loop pass), the **take lanes panel** appears under the arrangement. Each track with takes lists them: "Take 1 · start, length".

![Take lanes panel with a comp picked](images/take-lanes.png)

## Pick takes into a comp
1. Find the take you want in the track's list.
2. Press **Use** on it. That takes the whole range of that take into the comp. Using another take later paints over the part of the comp it covers.
3. The line under the lists shows how many comp regions and crossfades the comp has.

Each pick is one undo step, named **Set comp**. A pick that cannot be applied (unknown take, empty range, range outside the take, or a bad fade length) is refused with a message and changes nothing.

## Crossfades
**Crossfade (samples)** and **Curve** (Linear or Equal power) set the automatic crossfade at every point where the comp changes from one take to another. A length of 0 means no crossfade. They are enabled once the track has a comp.

## Save and reopen
Takes, lanes and comps are saved with the project and come back unchanged when you reopen it. Data from a newer version that this version does not know is kept.

## Not available yet
**Comp playback is not available yet.** The panel says "Comp playback not available yet" and has no play control; the comp is stored and edited, but the timeline does not play it. Choosing among takes by range inside a take (splitting a take into several picks) is also not available; **Use** takes a whole take.

Related: [Recording](recording.md), [Music basics](basics.md).
