# Take stacks

Group several Library takes of the same moment behind one timeline clip, then swap, split or confirm the shown take. Library originals are never deleted. This is separate from Music Studio [take lanes and comping](../music/take-lanes.md) and from Music Video Takes.

**Where:** select one clip → Properties → **Take stacks** (closed by default, like Alternates).

![Take stacks: suggested group and stacked takes](images/ca-takes-stacked.png)

## Stack suggested takes

1. Select one clip on the timeline.
2. Open **Take stacks**. Suggestions list groups that share a name stem and similar length (at most five shown; recognition looks at no more than 5 000 Library items).
3. Press **Stack** on a suggestion. The other takes are stacked behind the clip; a note confirms that originals stay in the Library.
4. Or press **Ctrl K** → **Stack suggested takes** while the inspector is open (`takeStack.stackSuggested`).

If no groups are found, the panel says so. Protected (`mmlib:`) media is refused and the clip is unchanged.

## Swap, split and confirm

Once a stack exists:

- **Showing:** names the active take.
- **Swap** — show another take on this clip (one undo step).
- **Split** — move that take to its own clip in the next free, editable, unlocked lane at the same timing. If there is no such lane, nothing changes and a note explains why.
- **Confirm take** — keep the shown take and close the stack (undo brings the stack back). Also available as **Ctrl K** → **Confirm take** (`takeStack.confirm`).

![Suggested take groups ready to stack](images/ca-takes-suggested.png)

## Good to know

- Stacks reuse the existing [Alternates](clip-alternates.md) ring (up to 12 choices). Projects that use them open in older builds, but those builds will not save over them.
- Recognition is a name-and-length suggestion only; you confirm. Fingerprint, transcript or framing matching is not available yet.
- Swap and Split stay in the inspector (they need a take id); only Stack suggested and Confirm are in Command Search.

## Related

- [Alternates on a clip](clip-alternates.md)
- Music: [Take lanes and comping](../music/take-lanes.md)
- Tutorial: [Stack interview takes](../tutorials/take-stacks.md)
