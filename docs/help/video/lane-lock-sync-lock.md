# Lane lock, mute, solo, hide and colour

Keep a timeline lane from changing by accident, silence or hide it in Preview and export, solo only that row, or give the row a named colour. Sync lock keeps several lanes moving together when you insert or extract.

![Lane lock and sync lock on the Advanced timeline (Mirage)](images/lane-lock-sync-lock-mirage.png)

## Lock a lane

1. Select a clip on the lane (or a music piece on the Music row).
2. Press the **lock** chip (padlock icon) on the lane header when the label column is wide enough, or run **Lock track** from Command Search (Ctrl K).
3. A locked lane refuses inserts, trims, moves, deletes and panel look edits (border, background). Moving clips *onto* a locked lane is also refused. The refusal names the lane the same way the header does (for example “Main is locked” or “Music is locked”). The header tints and shows a lock glyph; clips on that lane look dimmed and hatched (including over thumbnails).
4. Click the lock chip again (or run the command again) to unlock.

Lock is saved in the project. Old projects open unlocked.

## Mute and solo

- **Mute** (M chip, same as the Mixer): the lane stays in the project. Panel mute silences that panel’s sound and omits its picture from Preview and export. Music mute silences the music row.
- **Solo** (S chip): only soloed panels are heard; when any panel is soloed, only soloed panels’ pictures are drawn. Music solo works the same way for the soundtrack.

Mute and solo are saved with the project (panel settings / mix). They are not the same as hiding a row only in the timeline view.

## Hide and named colour

- **Hide** (**H** chip when the label column is wide enough, about 186 px and up): omits a panel’s picture from Preview and export, or silences Music when the music row is hidden. Content and timing stay. This is separate from the timeline’s “More → hide row” list, which only changes what you see while editing and never changes export.
- **Colour** (swatch chip next to **H**): cycles the Mixer named palette for the lane header band (display only). Click past the last colour to clear. It does not change the picture pixels.

Hide and colour are saved on the arrangement. Projects that use them stamp `track-state` in `requires` so older builds will not save over and drop them. The assistant can also use `lane.hide` and `lane.color`.

## Sync lock

1. Turn **Sync lock** (chain-link icon) on for every lane that should stay in step (including Music when you want the soundtrack to follow).
2. An **insert** on one sync-locked lane puts a black gap (or a silence spacer on Music) on the other sync-locked lanes so later clips shift by the same amount.
3. **Extract** (Shift+Delete / ripple delete) closes the same amount on those peers.
4. Overwrite, replace, and ordinary Lift (Delete) stay local — they do not shift peers.

Sync lock is not the same as a panel **link** (links share looks such as effects). Both can be on at once; a locked lane still refuses edits first.

## Good to know

- Header chips: **M** / **S** from about 120 px; padlock = **Lock track** and chain = **Sync lock** from about 150 px; **H** / colour swatch from about 186 px. Icons are used so lock is never confused with the toolbar size group **S M L**.
- Titles / Captions (and Overlays) do not show lock chips: those rows are text/overlay groups, not panel or Music lanes. Lock and sync lock apply to video panel lanes and the Music row only.
- Screen-reader / tooltip text uses **Lock track** and **Sync lock**.
- Projects that use lock or sync lock stamp `core-edit-lane-lock` in `requires` so older builds will not save over and drop the flags.
