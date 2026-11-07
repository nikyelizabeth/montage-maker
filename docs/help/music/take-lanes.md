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

## Playing and mixing a comp
A track that has a comp **plays its comp**: press Play on the transport as usual, and **File > Export > Mix as WAV…** renders the same comp. While a comp is set, the clips on that track are not played (they are kept in the project and play again if the track has no comp). The panel shows this note under the lists. At every take change the crossfade you set is applied; with 0 the takes are cut hard. A take whose audio file cannot be found is silent, like a missing clip. In a protected project the comp is played and rendered the same way, and the mix is saved encrypted.

## Not available yet
Choosing among takes by range inside a take (splitting a take into several picks) is not available; **Use** takes a whole take.

## Clear comp
Press **Clear comp** to remove the track's comp so the track plays its own clips again. It is one undo step, named **Clear comp**. The takes stay in the lanes, so you can build a new comp. The button is enabled only while the track has a comp.

Related: [Recording](recording.md), [Music basics](basics.md).
