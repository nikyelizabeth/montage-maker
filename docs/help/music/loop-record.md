# Loop recording, takes and comping part of a take

Record the same part several times, keep every pass as a take, and build one performance (a comp) from the best parts.

## Record takes
1. Set a loop on the transport (loop start and end) and turn the loop on. Optional: set **Punch in** / **Punch out** and turn **Punch** on to keep only that part of each pass (see [Recording](recording.md)).
2. Arm the track and choose **Record**. Every pass through the loop becomes one take. Choose **Stop recording** when you have enough.
3. The whole recording is one undo step named **Record**.

Where the takes go:
- The first loop recording on a track creates its take lane. The newest pass is the clip on the timeline.
- A track that already has a take lane (an earlier loop recording, or the **Lead vocal** / **Harmony vocal** tracks of the vocal template) collects **every** new recording in that lane, single passes too. So record, stop, record again also builds a take list.
- A track with a comp plays its comp. A new recording is painted into the comp over the range it covers, so you hear what you just recorded. The rest of the comp and its crossfade stay as they were. **Undo** takes the whole recording out again, comp change included.
- Recording never deletes or overwrites earlier audio: older passes stay as takes and clips stay on the track.

## Comp part of a take
In the take lanes panel under the arrangement, **Use picks** chooses what **Use** takes from a take:
- **Whole take** (default): the take's full range.
- **Loop range**: only the part of the take inside the loop markers.
- **Punch range**: only the part inside the punch in/out markers.

The markers count whether loop or punch is switched on or off, so you can mark a phrase with them and comp it without recording. A choice is disabled while its markers are not set, and **Use** is disabled on a take that lies outside the chosen range. Each pick is one undo step (**Set comp**). Change a region's take afterwards with **Previous take** / **Next take** (see [Take lanes and comping](take-lanes.md)).

![Take lanes panel: Use picks set to Punch range, and the comp has Take 1, then Take 2 for 1.00–2.00 s, then Take 1 again](images/loop-record-range-pick.png)

## Undo
Every comp change (**Use**, **Next take**, **Remove region**, **Clear comp**) and every recording is a separate step. **Edit › Undo** (Ctrl Z) goes back one step at a time; **Redo** (Ctrl Y) brings it back.

## Limits
- A project holds at most 4096 takes. Past that, a new recording is added as a clip only (its newest pass) and a message says so. All passes stay saved on disk.
- The audio engine keeps up to 256 passes of one loop recording as separate takes; later passes join the last take.
- There is no drag-to-select range on the take lanes yet; use the loop or punch markers.
- Checked with unit tests (recording into lanes and comps, range picks) and an app check with seeded takes (range pick, undo, redo). Recording with a physical input was not repeated for this page.

Related: [Recording](recording.md), [Take lanes and comping](take-lanes.md), [Metronome, count-in and tuner](metronome-tuner.md).
