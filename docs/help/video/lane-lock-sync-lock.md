# Lane lock and sync lock

Keep a timeline lane from changing by accident, or keep several lanes moving together when you insert or extract.

![Lane lock and sync lock on the Advanced timeline (Mirage)](images/lane-lock-sync-lock-mirage.png)

## Lock a lane

1. Select a clip on the lane (or a music piece on the Music row).
2. Press the **L** button on the lane header (when the label column is wide enough), or run **Lock / unlock lane** from Command Search (Ctrl K).
3. A locked lane refuses inserts, trims, moves and deletes. The refusal names the lane (for example “Panel 1 is locked” or “Music is locked”).
4. Click **L** again (or run the command again) to unlock.

Lock is saved in the project. Old projects open unlocked.

## Sync lock

1. Turn **Y** on for every lane that should stay in step (including Music when you want the soundtrack to follow).
2. An **insert** on one sync-locked lane puts a black gap (or a silence spacer on Music) on the other sync-locked lanes so later clips shift by the same amount.
3. **Extract** (Shift+Delete / ripple delete) closes the same amount on those peers.
4. Overwrite, replace, and ordinary Lift (Delete) stay local — they do not shift peers.

Sync lock is not the same as a panel **link** (links share looks such as effects). Both can be on at once; a locked lane still refuses edits first.

## Good to know

- Header buttons: **L** = lock, **Y** = sync lock, **M** / **S** = mute / solo (same as the Mixer). Lock and sync show at the default label column width (about 150 px) and wider.
- Screen-reader / tooltip text names Lock and Sync lock on those buttons.
- Projects that use lock or sync lock stamp `core-edit-lane-lock` in `requires` so older builds will not save over and drop the flags.
