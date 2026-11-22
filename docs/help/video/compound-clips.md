# Compound clips

A **compound clip** groups two or more neighbouring clips in one lane into a single host clip. You can move, trim and treat the host as one piece, then **Open** it to edit what is inside. Preview and export flatten the same nesting, so what you see matches what you deliver.

![Compound open with Parent crumb (Mirage)](images/tl-compound-open-1280x800.png)

## Use it
1. Select **two or more** clips that sit next to each other on the **same** video lane.
2. Right-click → **Group into compound clip**, or **Ctrl+K** → **Group into compound clip**. One undo step. The clips become one host; a new sequence holds the insides.
3. Select the host → **Open compound clip** (context menu or Ctrl K). The timeline shows the nested sequence. A **◂ Parent** crumb above the [sequence tabs](sequences.md) returns you to the sequence that holds the host and selects that host.
4. **Ungroup compound clip** (one selected host) puts the original clips back in place. One undo step.
5. Trim the host on the parent timeline like any clip. Opening again shows the window you left.

![Returned to the parent with the host selected](images/tl-compound-returned-1280x800.png)

## Limits
- Group needs two or more unlocked clips on one lane; empty or locked lanes are refused (toast with the reason).
- Host effects / filters are **not** applied over the whole group yet. Partial-window trims of reverse or boomerang children at the host edge can drop that child from the flatten.
- There is no Inspector panel for group/ungroup yet — context menu and Ctrl K only.
- Nesting depth is limited by the flatten rules; a broken or cyclic nest is left alone rather than guessed.
- This is not multicam angle switching (see [Multicam editing](multicam-editing.md)) and not Music Video [multicam takes](../music-video/music-video-assists.md#multicam-takes).

## Interface levels
Available in Video and Music Video when a montage is open. Quick / Standard / Pro do not hide the commands.

## Evidence
Units `test/compound.test.ts` (`flattenCompounds` shared by preview and export). Harness `planning/app/checks/tl-compound-ui.mjs` (group, open, Parent, trim, undo, save/reopen, ungroup). Help images: `tl-compound-open-1280x800.png`, `tl-compound-returned-1280x800.png`, `tl-compound-reopen-1280x800.png`.
