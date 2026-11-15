# Disable clip

Disable keeps a clip on the timeline so its place and length stay put, but the clip is **not** shown in the preview, **not** heard, and **not** exported. Re-enable brings the same source back.

## How to use it

1. Select one or more clips on the Video (or Music Video) timeline.
2. Press **V**, choose **Disable clip** from the clip’s right-click menu, run **Disable / enable clip** from Ctrl K, or tick **Disable clip** in the clip inspector.
3. The clip looks **dimmed and hatched** on the timeline (not colour alone) and shows an **[Off]** label when there is room.
4. Press **V** again (or clear the inspector tick / choose **Enable clip**) to restore picture and sound.

## Behaviour

| | |
|---|---|
| Timeline place | Unchanged (no ripple; neighbours stay where they are) |
| Preview / export | Black filler for picture; silent for that clip’s sound |
| Source | Still linked — disable does not remove media from the Library |
| Trim / selection | Still apply to a disabled clip |

Disable is saved with the project. Older builds that do not know it open the file read-only for overwrite so they cannot strip the flag.

## Screenshots

Disabled clip on the Advanced Video timeline (first bar dimmed + hatched; preview black at that frame). Themes: Mirage, Light, High contrast.

![Disable clip — Mirage](images/ce-disable-mirage-1366x768.png)
![Disable clip — Light](images/ce-disable-light-1366x768.png)
![Disable clip — High contrast](images/ce-disable-hc-1366x768.png)
