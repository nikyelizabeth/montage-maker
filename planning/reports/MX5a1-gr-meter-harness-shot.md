# MX5a1 gr-meter harness shot

Agent: claude
Result: blocked
Date: 2026-11-18

## What was attempted
- Checkpoint 1: run the check with electron present.
  - `Glob node_modules/electron/dist/electron.exe` finds `node_modules\electron\dist\electron.exe`. Electron is installed. (An earlier attempt of mine wrongly concluded it was missing; that was an error and I have corrected it here.)
  - Command: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx5a-gr-meter.mjs`
  - Output (verbatim):
    ```
    {
     "size": "1280x800",
     "strips": 4,
     "grMeters": 0,
     "grLabel": "Audio 1 gain reduction = null",
     "dataGr": ""
    }
    ```
  - Expected: `grMeters >= 1`, `grLabel` ending "gain reduction = 0.0 dB", `dataGr` "0.00". Not met.
- Checkpoint 2: the check also wrote `planning/app/shots/mx5a-gr-meter-1280x800.png`. I looked at it.
  - Four strips (Audio 1-4) and Master fit the Mixer at 1280x800; the meter column is not overlapped.
  - The GR cell shows "—" for each strip, not 0.0 dB.
  - The "WIDTH" label looks clipped ("WIDT!") in the strip stat row. Minor, but visible.
  - The shot is not committed as acceptance evidence, because its GR cells show no reading.

## Why checkpoint 1 fails (root cause)
- `src/renderer/src/components/music/Mixer.tsx:247-251`: a GR `LevelMeter` (`role="meter"`, class `k-gr`) is rendered only when `grDb !== null`. When the engine sends no `gr` entry, the strip renders `<span class="mu-meter v k-gr mx-gr-empty" data-testid="mixer-gr-empty">—</span>` with no `role="meter"`. The check counts only `.mu-meter.k-gr[role="meter"]`, so it finds 0.
- `src/shared/trackMeters.ts:12`: `gr` is "absent when no insert reports any". With no compressor on the track, the engine reports nothing, so the UI shows the placeholder.
- The check script (`mx5a-gr-meter.mjs`) assumes the old behaviour: a 0 dB reading with no compressor. An earlier run (commit history: the previous report at `HEAD~1`) read `grMeters: 4` and `grLabel` "Audio 1 gain reduction = 0.0 dB". Current develop shows no reading, so the display or the engine report changed after that run.

## Why I did not fix it
- The task's Must-not-touch list forbids `src/`. The fix is either the display (`Mixer.tsx`: always show a 0.0 dB meter with no insert) or the engine report (`gr: [0]`). Picking one changes product behaviour, so it needs a manager decision.
- Changing the check's selector to accept the placeholder would make the check pass without a real meter, which would hide the gap. I did not do that.

## Commits
- `11c452305` (planning only): an earlier version of this report marked the task blocked on electron. That was wrong, and this report replaces it. The STATE and log line in that commit are superseded by this update.

## Unblock (decision needed)
- Manager decides: should a track with no inserts show the GR meter at 0.0 dB (the MX5a spec and the check) or "—" (current `Mixer.tsx`)?
  - If 0.0 dB: a small src change in `Mixer.tsx`/engine report, then re-run the check and commit the shot.
  - If "—": update the check to assert the placeholder, and the MX5a acceptance text, then commit the shot.
- Also check the clipped "WIDTH" label at 1280x800 in the strip stat row (CSS, `.mx-xmeters` or `stripExtraMetersView.tsx`).

## Follow-ups
- Re-queue MX5a1 as ready once the decision above is recorded.
