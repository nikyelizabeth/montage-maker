# Project branches

A **branch** lets you try a different cut without risk. It starts as a copy of what you see now; media is never copied. The original is the **main** branch.

## Open and make one

- File → **Branches** → **Branches…** (or Ctrl K → **Branches…**).
- **New branch…** asks for a name (up to the shown limit). After the first branch a switcher appears in the studio bar next to the variation switcher.
- **Show this branch** (or Ctrl K → **Next branch**) switches the project to it. Switching is one undo step.

## Rename and delete

**Rename** changes the name. **Delete…** asks first; the branch you are viewing and **main** cannot be deleted. Media and other branches stay as they are.

## Compare and merge

- **Compare…** lists what differs between the branch you view and another one, and lets you show either in the preview. There is no side-by-side playback.
- **Merge…** shows the other branch’s changes with a tick box each. Tick the ones to bring in. Where both branches changed the same item, choose **Keep mine** or **Take theirs**; the merge button only applies a conflict when you chose **Take theirs**. The whole merge is one undo step.
- Merging music/instrument data or scene timing is refused, with the reason shown in the list.

## History

**History** lists what was created, switched, renamed, deleted and merged.

## Limits

- Branches are stored inside the project (encrypted if the project is protected).
- Branches are not variations: a variation follows the master; a branch is an independent copy of the cut. See [Linked variations](linked-variations.md).

## Related

- [Linked variations](linked-variations.md)
