# Lane lock and sync lock

Keep a timeline lane from changing by accident, or keep several lanes moving together when you insert or extract.

![Lane lock and sync lock on the Advanced timeline (Mirage)](images/lane-lock-sync-lock-mirage.png)

## Lock a lane

1. Select a clip on the lane (or a music piece on the Music row).
2. Press the **lock** chip (padlock icon) on the lane header when the label column is wide enough, or run **Lock track** from Command Search (Ctrl K).
3. A locked lane refuses inserts, trims, moves and deletes. The refusal names the lane (for example “Panel 1 is locked” or “Music is locked”). The header tints and shows a lock glyph; clips on that lane look dimmed and hatched.
4. Click the lock chip again (or run the command again) to unlock.

Lock is saved in the project. Old projects open unlocked.

## Sync lock

1. Turn **Sync lock** (chain-link icon) on for every lane that should stay in step (including Music when you want the soundtrack to follow).
2. An **insert** on one sync-locked lane puts a black gap (or a silence spacer on Music) on the other sync-locked lanes so later clips shift by the same amount.
3. **Extract** (Shift+Delete / ripple delete) closes the same amount on those peers.
4. Overwrite, replace, and ordinary Lift (Delete) stay local — they do not shift peers.

Sync lock is not the same as a panel **link** (links share looks such as effects). Both can be on at once; a locked lane still refuses edits first.

## Good to know

- Header chips (wide label column, about 150 px and up): padlock = **Lock track**, chain = **Sync lock**, **M** / **S** = mute / solo (same as the Mixer). Icons are used so lock is never confused with the toolbar size group **S M L**.
- Titles / Captions (and Overlays) do not show lock chips: those rows are text/overlay groups, not panel or Music lanes. Lock and sync lock apply to video panel lanes and the Music row only.
- Screen-reader / tooltip text uses **Lock track** and **Sync lock**.
- Projects that use lock or sync lock stamp `core-edit-lane-lock` in `requires` so older builds will not save over and drop the flags.
