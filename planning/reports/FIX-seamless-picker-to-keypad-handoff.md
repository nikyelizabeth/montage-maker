# FIX-seamless-picker-to-keypad-handoff — report

Agent: claude-opus
Result: done (UI review queued: planning/queue/3495a21-UIREVIEW-FIX-seamless-picker-to-keypad-handoff.md)

## Journey status
Profile sign-in journey (splash/picker -> choose profile -> keypad -> unlock): no regression; the picker -> keypad step is now one screen
in the app harness (no window gap, identical bounds, one taskbar window outside a ~60-80 ms overlap). Unlock itself untouched.

## What was wrong (owner: "two login screens")
From the code before this change (not harness-measured on the old build; see Deviations):
1. The picker window closed itself the moment a tile was clicked (`w.close()`), *before* the profile process was even started.
2. The profile process then showed its 440x270 splash centred on the primary display, then its editor window at the profile's own saved
   bounds — so the user saw: picker closes -> nothing / splash -> a new window elsewhere and in another size.
3. The picker window was 820x620 with the OS title bar and followed the Windows light/dark setting (Light on this PC), while the
   keypad window is >= 1100x700, integrated title bar, Mirage theme: a second, different-looking screen even when placed well.

## What changed (modules: src/main/pickerRole.ts, launcher.ts, windowHandoff.ts (new, pure), ipcGuard.ts (createPickerWindow), pickerPage.ts, index.ts (createWindow hand-off reveal, switch-user hand-back), renderer styles.css (keypad entrance))
- **Picker stays until the keypad is painted.** On a click the picker window shows an "Opening…" hand-over page (brand lockup, the
  chosen avatar + name where the keypad card puts them) and keeps the window up. It sends its window placement (x, y, width, height,
  maximized, fullscreen — numbers only, strictly validated, `parsePlacement`) inside the existing one-shot hand-off message, plus the
  name of a one-shot "shown" pipe the picker holds (`awaitShown`).
- **Profile window opens hidden in the same place.** `createWindow` waits at most 4 s for the hand-off (normally already there), uses
  `profileWindowStart` (picker bounds kept inside the work area they are mostly on — taskbar-safe; off every display = normal start),
  skips the splash, keeps the window hidden through ready-to-show until the first screen is in the DOM (`[data-login-stage]` when
  locked, `#root > *` otherwise; timers, not rAF; 8 s fallback), then shows it (or `maximize()`, which shows in one step) and says
  "shown" (`tellShown`). The picker then hides and destroys its window. The test-window hook no longer reveals this window early.
- **Same look.** The picker window is made by `ipcGuard.createPickerWindow` with the editor's integrated title bar, the editor's
  window background, show-on-first-paint, a drag strip; the picker process sets `nativeTheme.themeSource` from the neutral pre-unlock
  appearance (Mirage) so its pages no longer follow Windows light mode; the page background uses the lock screen's radial gradient.
  The picker opens at the editor minimum 1100x700 centred in the work area.
- **One taskbar button.** Before launching, the picker window takes the profile's AppUserModelId (`setAppDetails`), so both windows
  group under one button during the overlap (restored to the picker's id on failure).
- **Keypad entrance** (renderer CSS): entry + actions fade/slide in under the avatar (`--motion-slow`, 0 under reduced motion).
- **Way back (checkpoint 3).** Choose another profile / sign-out (non-lingering) start the picker with `--mm-from=<pipe>`; the profile
  holds the pipe, answers the picker's "placement" request, and hides its window only after the picker says "shown". Fallback: plain start.
- **Splash -> picker (checkpoint 3).** The picker process never had a splash; its window now appears only on first paint with the
  matching background (no white/empty frame). Nothing else to hand over.
- **Failure path (checkpoint 4).** A failed/capped start returns the picker to the tiles with the message (`notice`, role=alert); the
  picker stays. User/sign-up forms show the error in their form. If the profile never says "shown", the picker goes after 20 s.
- Security: the command line still carries only id / hand-off pipe / project path (`--mm-from` is a random pipe name, validated);
  placement is numbers only; nothing about a hidden profile is drawn on the hand-over page (brand + "Opening…" only for username
  sign-in); the picker window is still script-free, sandboxed, no preload, no IPC (guard test moved to `createPickerWindow`).

## Measurement (checkpoint 1 / 5) — real app, `node planning/app/checks/fix-seamless-handoff.mjs after`
Win32 window sampler (EnumWindows every ~17-19 ms: bounds, visible, cloaked, minimized, maximized, taskbar-eligible), isolated %TEMP%
family, background windows, Nicole with a PIN, picker spawns the profile process itself. Last run (verbatim):
```
picker window before click: {"pid":113856,...,"x":4012,"y":692,"w":1116,"ht":708,"vis":1,"cl":0,"min":0,"max":0,"tb":1} profile window first shown: {"pid":122248,...,"x":4012,"y":692,"w":1116,"ht":708,"vis":1,"cl":0,"min":0,"max":0,"tb":1} at + 1476 ms; picker hidden at + 1542 ms
strip: [{"at":100,"sampleT":120,"visible":["picker 4012,692 1116x708"]},{"at":300,"sampleT":310,"visible":["picker 4012,692 1116x708"]},{"at":600,"sampleT":612,"visible":["picker 4012,692 1116x708"]},{"at":1000,"sampleT":1015,"visible":["picker 4012,692 1116x708"]},{"at":2000,"sampleT":2002,"visible":["profile 4012,692 1116x708"]},{"at":4000,"sampleT":4006,"visible":["profile 4012,692 1116x708"]}]
  t=-551ms Pvt@4012,692,1116x708 P-@26,26,3840x1023
  t=244ms F-@52,52,3840x1023 Pvt@4012,692,1116x708 P-@26,26,3840x1023
  t=820ms F-@4020,692,1100x700 F-@52,52,3840x1023 Pvt@4012,692,1116x708 P-@26,26,3840x1023
  t=846ms F-@2002,346,1116x708 F-@52,52,3840x1023 Pvt@4012,692,1116x708 P-@26,26,3840x1023
  t=877ms F-@4012,692,1116x708 F-@52,52,3840x1023 Pvt@4012,692,1116x708 P-@26,26,3840x1023
  t=1476ms Fvt@4012,692,1116x708 F-@52,52,3840x1023 Pvt@4012,692,1116x708 P-@26,26,3840x1023
  t=1542ms Fvt@4012,692,1116x708 F-@52,52,3840x1023 P-@26,26,3840x1023
PASS no window gap after the click (no run of more than 1 sample without a visible app window) {"samplesAfterClick":446,"gapSamples":0,"longestRun":0}
PASS profile window bounds = picker window bounds (±1 px), same maximized state {"picker":[4012,692,1116,708,0],"profile":[4012,692,1116,708,0]}
PASS picker window goes only after the profile window is shown (overlap >= 0 ms) {"overlapMs":66}
PASS taskbar-eligible app windows: 1 except during the swap overlap (max 2, both under one AppUserModelId) {"max":2,"samplesWith2":4}
PASS profile window shows the keypad stage (no second chooser) {"stage":"pad","choose":false,"shot":"seamless-handoff-after-1-keypad.png"}
RESULT after: all 7 passed
```
(P = picker, F = profile; v visible, `-` hidden, t taskbar-eligible. The profile window is created hidden at +820 ms, moved hidden, shown
at +1476 ms exactly on the picker's rectangle; the picker is hidden 66 ms later. Earlier runs: shown +927/+949 ms, overlap 61/76 ms.
x=4012 is where the test-window hook parks background windows on this PC's displays.)

"Frame strip": window state at +100/+300/+600/+1000/+2000/+4000 ms is the `strip` line above; page shots:
- before: planning/app/shots/seamless-handoff-after-0-picker.png (tiles, Mirage)
- during: planning/app/shots/seamless-handoff-after-0b-handover.png (+~250 ms: lockup, Nicole avatar + name, "Opening…")
- after: planning/app/shots/seamless-handoff-after-1-keypad.png (keypad stage)
- raw samples: planning/app/shots/seamless-handoff-after-samples.json

An earlier run of the same check before the theme fix showed the picker page in **Light** (Windows setting) and the keypad in Mirage —
a full light->dark flash at the swap. Fixed (`nativeTheme.themeSource` in the picker process) and re-shot; both are Mirage now.

## Self-check against the images (Login.png intent + keypad)
| element | keypad (after) | picker / hand-over (before) | status |
|---|---|---|---|
| theme / background | Mirage, radial glow | was Light (OS) -> Mirage, same radial glow | fixed |
| title bar / caption buttons | integrated | was OS frame -> integrated (same chrome options) | fixed |
| window bounds / state | 1116x708 at picker rect | identical (harness, ±0 px) | fixed |
| brand | inline lockup top | hand-over page: inline lockup top (y≈80 vs ≈78) | fixed |
| avatar + name | 60 px avatar centre y≈155, name y≈200 | hand-over: centre y≈138, name y≈188 | ~15-20 px offset, recorded (low) |
| keypad | fades/slides in (280 ms) | not on picker (owner: hidden until a profile is clicked) | as designed |
| footer | Version · encrypted · Theme | hand-over: Version · encrypted | low |

## Tests (verbatim counts)
- `node --import ./test/ts-hooks.mjs --test test/windowHandoff.test.ts test/pickerPage.test.ts`: tests 16, pass 16, fail 0 (13 new hand-off tests: bounds hand-off, taskbar-safe fit, placement parsing, message round trip, launch passes placement only to a new process, --mm-from, real-pipe shown/placement, time-out, hand-over page, first-screen script).
- `test/launcher.test.ts`, `loginChooser`, `startupGateSinglePicker`, `splashWindow`, `loginPickerButton`: 32/32 pass.
- `test/windows.test.ts`: 17/17 (guard test updated: the picker no longer makes its own window; the script-free/sandbox/no-preload/no-registry assertions now apply to `createPickerWindow`).
- Full suite (`node --import ./test/ts-hooks.mjs --test --test-timeout=60000 --test-concurrency=8 test/*.test.ts test/*.test.tsx test/ui/*.test.ts`): **# tests 3592, # pass 3587, # fail 0, # skipped 5**.
- Earlier full runs: 1st failed only the old windows guard test (fixed above); 2nd failed only `restoreDrill (protected/sealed)` "no plaintext in the sealed backup": the test looked for the 2-byte string `v2` in random ciphertext (~1 in 800 runs). Fixed the test to look for the real plaintext `"title":"v2"` (stronger, not quarantined); recorded as a flaky security test fixed.
- `npm run typecheck`: clean. `npm run build`: ok. `npm run docs:map`: regenerated (1598 files).

## Deviations / not done
- Checkpoint 1 "measure first": the old build was not re-measured with the harness (the check was written after the fix); the "before"
  behaviour above is read from the code. The old check fix-double-login-picker-flow.mjs could not even reach the picker's own child.
- Not harness-verified (unit-tested / by construction only): maximized and fullscreen hand-off (`maximize()` at reveal), the way back
  (Choose another profile -> picker in place), the failure path (message on the tile page), username/sign-up/guest hand-over. The
  check covers the main path (click a tile, locked profile).
- Taskbar: "one entry" is measured as taskbar-eligible windows (max 2 during the 60-80 ms overlap, under one AppUserModelId so Windows
  groups them in one button). A screen-recorded taskbar was not captured.
- Frames: page screenshots per stage + 17 ms window samples instead of composited desktop frames (background-window harness).
- Owns note: pickerPage.ts (hand-over page, notice, drag strip, background) and src/main/windowHandoff.ts (new) were touched as part of
  the picker hand-off; launcher.ts (hand-off message) likewise; test/restoreDrill.test.ts fixed for the flake.
- Help page: no user-facing feature or text added beyond "Opening…"; no help change.

## Follow-ups
- planning/queue/3495a21-UIREVIEW-FIX-seamless-picker-to-keypad-handoff.md (independent UI review, required by the UI reviewer rule).
- Possible polish (for the review to decide): align the hand-over avatar exactly with the keypad's at every window height.
