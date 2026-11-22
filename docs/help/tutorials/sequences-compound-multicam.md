# Sequences, a compound clip, and multicam cuts

This tutorial is the newly possible **J4** filmmaker stage for multiple timelines and nested edits: add a second sequence, group a compound clip, and (when a multicam group is present) cut angles on the switch bar. It is not a full multicam production course, not picture-lock, and not Music Video [Takes](../music-video/music-video-assists.md#multicam-takes).

Use your own footage. **No Open-demo** montage ships these steps (the existing demo remains music-only). Building a brand-new multicam group from the Library is not finished in Video yet — step 4 only applies if your project already has a multicam group.

## Steps

1. Open or create a **Video** project and put at least two short clips on **Video 1**.
2. Press **Ctrl+K**, type **New sequence**, press **Enter**. Confirm the tab strip shows **Sequence 1** and **Sequence 2**. Switch back to Sequence 1 with a click or the arrow keys. See [Sequence tabs](../video/sequences.md).
3. On Sequence 1, select two neighbouring clips on the same lane. Right-click → **Group into compound clip** (or Ctrl K). Open the host (**Open compound clip**), check the **◂ Parent** crumb, then return. Undo with **Ctrl+Z** if you want the separate clips back. See [Compound clips](../video/compound-clips.md).
4. **Only if** the multicam bar is visible: move the playhead, click another angle (or Ctrl K **Multicam: cut to angle 2**), confirm one undo restores the previous cut, and try **Reference audio** vs **Audio follows video**. See [Multicam editing](../video/multicam-editing.md). If the bar is missing, skip this step — that is expected until group-create UI ships.
5. Save, quit, reopen. Confirm the extra sequence and any compound host are still there. If you made multicam cuts, confirm they survived too.
6. With the sequence you care about open, start **Export video** and check the file (preview and export share the same flatten).

## Limits

- Journey stage **J4 / multicam-timeline** remains **partial** until a full ingest → sync → cut → export pass is measured on real multi-camera media.
- Do not confuse this with Music Video Takes (song Sync / Build angles / beat snap).
- No bundled demo project for these steps.

## Shortcuts used

| Step | Keys / control |
|---|---|
| New / next / previous sequence | **Ctrl+K** → New / Next / Previous sequence; tab strip **+** and arrows |
| Group / ungroup / open / parent | Context menu or **Ctrl+K**; **◂ Parent** crumb |
| Multicam cut / audio mode | Angle buttons; **Ctrl+K** Multicam…; bar **Reference audio** toggle |
| Undo | **Ctrl+Z** |
