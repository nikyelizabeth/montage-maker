# Auto scene switching (in development)

Auto switching cuts to another Live scene when a rule matches. It is part of Live Studio (development flag only). Automation never starts **Go Live** or any network by itself.

No screenshot yet: the in-app harness is paused for this build.

## How to use it

1. Open the Live page and find **Auto switching**.
2. Choose **When**: **Active speaker (level)**, **Focused app / window**, **Timer**, or **Idle**.
3. Fill the fields for that kind (source + threshold, title text, or seconds), pick **Switch to**, and press **Add rule**.
4. Press **Re-arm** when you want automation on. A manual cut or **Take** turns it off; only **Re-arm** turns it back on. **Turn off** disarms without deleting rules. **Undo** restores the last rules edit.

## Rule kinds

| Kind | Fires when |
|---|---|
| Active speaker | A source’s level stays above a threshold |
| Focused app / window | The focused app or window title contains your text |
| Timer | Every N seconds since the last switch (can cycle scenes) |
| Idle | No input activity for N seconds |

Lower priority numbers win. A rule must hold for its hold time, and automatic switches respect a minimum dwell so scenes do not flap. A rule aimed at a missing scene is ignored.

## Limits today

- Locked sessions refuse automatic switches.
- Focused-app matching needs a focus reader; if focus is unavailable the app rule simply does not fire.
- Live Studio is not on in ordinary installed apps. Real multi-camera operator runs are **hardware unverified** unless OWNER-PRESENT evidence exists.

## What it will never do without you

- Arm itself after a manual cut.
- Start a broadcast, open a microphone, or change network settings.
