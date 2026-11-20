# Slow-motion conform

Place a high-frame-rate video (60 / 120 / 240 fps, and the usual broadcast rates) in a lower-fps project and play **every source frame** instead of dropping frames. The clip plays at `project fps ÷ source fps` (for example 24 ÷ 120 = 0.2×). That speed can be slower than the normal 0.25× floor; only this conform path is allowed below 0.25×.

## Use it
1. Select one or more **video** clips on the timeline.
2. Open the inspector **Selection** tab → **Speed**.
3. Press **Conform to project rate**. Montage probes the file’s frame rate; if the source is faster than the project and is constant frame rate, the clip is retimed and a **Conform …×** badge appears on the timeline. (Also in Ctrl K.)
4. **Undo conform (1x)** clears conform and returns the clip to 1×.

Keep **Change the clip’s length with the speed** on if you want later clips to move when the clip gets longer (slow motion). Leave it off to keep the clip’s timeline length and use less of the source.

Sound still follows the existing speed rules: pitch is kept (tempo changes). Mute the clip’s own sound from the same Speed group if you want silence. Reversed clips and freeze frames cannot be conformed until you remove reverse/freeze.

## Limits and troubleshooting
| Situation | What happens |
| --- | --- |
| Variable frame rate (VFR) | Refused — use a constant-frame-rate copy. |
| Source fps ≤ project fps | Refused — nothing to slow down. |
| Unknown fps | Refused — probe the file first (open it in the media player if needed). |
| Photos / generators | Conform applies to videos only. |
| Manual speed presets (0.25×–4×) | Clear the conform flag; they never go below 0.25×. |

Preview and export use the same remapping (`speed.ts` / export `setpts`), so a conformed clip looks the same in both.

## Interface levels
Available in Video and Music Video when a montage is open. Quick / Standard / Pro do not hide it.

## Evidence
Unit fixtures `test/speed.test.ts` and `test/conform.test.ts` (CE-slowmo-conform): SPEED_MIN unchanged, conform 0.1 kept, known rates 23.976–240, VFR refused, preview `remapTime` matches export `timeRemap`.

Harness `planning/app/checks/ce-slowmo-conform.mjs`: Speed group buttons + Conform badge after a conformed clip.set.

![Clip inspector Speed group with Conform to project rate (Mirage)](images/ce-slowmo-conform-mirage.png)
