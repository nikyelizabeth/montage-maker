# FIX-DAW-ASIO2c-settings-audio-review

Agent: claude-opus
Result: done
Release: 1.6.11 · Lane A · single fix round for planning/reports/UIREVIEW-DAW-ASIO2c-settings-audio.md (no second UIREVIEW, review-loop cap)

## Journey status
Music Studio › Audio device setup › Measure round trip: no regression. The measurement now needs one deliberate confirm and names the right output; WASAPI device open/measure still works on this PC (harness, real device, no cable → honest no-loopback notice).

## What and why
- **Row 1** `src/renderer/src/components/music/roundTripText.ts` (new, pure): `measureOutputLabel`, `measureTipText`, `measureConfirmText`, `roundTripErrorText`. The view passes the open pair (`state.outputChannelStart` when ASIO is open, else 0). Main's `NO_LOOPBACK_MESSAGE` is unchanged (src/main is must-not-touch) and is rewritten in the view for pairs other than the first.
- **Row 2** "Measure round trip…" is now the trigger of the shared `Popover`; its panel is the confirm ("Connect output N to input 1 with a cable and turn monitoring off. A short click plays on output N." [Measure] [Cancel]). Only Measure calls `measureRoundTrip`. Focus starts on Cancel. Shared library change (`src/renderer/src/ui/Popup.tsx`, backward compatible, documented in docs/design-system/PATTERNS.md): render-function children with `close`, `disabled`, `testId`; Esc inside the popover (or on its open trigger) closes only the popover, not a surrounding Dialog (before, a popover in a Dialog lost Esc to the Dialog).
- **Row 3** Output channels moved into the facts list as `<dt>Output channels</dt><dd><Select/></dd>`, compact (240 px, Buffer size is 291 px), label visually hidden (still the accessible name), aligned with Input channels.
- **Row 4** One pair: Select `title` + InfoTip "This driver has one output pair."
- **Row 5** Measure trigger + its i-tip sit in the Round-trip latency `<dd>`; Driver settings… stays in its own row below. Facts rows are vertically centred so labels line up with the controls.
- **Row 6** Success state shot "Measured: 11.2 ms (11/11/2026)" in Mirage/Light/HC. **Deviation**: shot through a renderer-only test-hook button (`Preview measured round trip`, test page only, nothing plays or is saved), drawn by the real view logic. The null-device loopback cable is not reachable from the renderer without changing the `audio:debugNull` hook in src/main (must-not-touch). Real-engine success path stays covered by `test/asioDevices.test.ts` ("controller round trip: success is stored…"). Real-engine shot queued: planning/queue-hold/3513ba1b-POLISH-roundtrip-loopback-shot.md.
- **Row 8** 1440x900 shots in all 7 themes + keyboard step (Tab reaches trigger and i-tip, Enter opens confirm with focus on Cancel, Esc closes only the confirm, focus back on the trigger).
- **Help** docs/help/music/devices.md: cable instruction for ASIO pairs ("output 3"), the confirm step + keyboard, one-pair reason; images round-trip-confirm.png (new), round-trip-measured.png (new), round-trip-no-loopback.png and asio-fallback-notice.png refreshed.

Touched modules: renderer music view (AudioDeviceSetup, roundTripText), shared UI library (Popup.Popover), styles (.mu-audio-* only), harness check, help, design-system PATTERNS row, MAP.

## Difference table (UIREVIEW rows)
| Row | Before | After | Status |
|---|---|---|---|
| 1 (medium) | Tip/notice always "output 1" even for another ASIO pair | Tip, confirm and no-loopback notice say "output N" for the open pair (unit test start 0 + 2; harness DOM tip text WASAPI + ASIO) | fixed |
| 2 (medium) | "…" but click measured immediately | Shared Popover confirm; opening/Cancel/Esc measure nothing (MutationObserver: 0 starts), Measure runs it (1 start); shot in 7 themes × 2 sizes | fixed |
| 3 (medium) | Full-width label-above Select under label-left facts | Label-left fact next to Input channels, same x (387/387 at 1366, 424/424 at 1440), 240 px ≤ Buffer size 291 px | fixed |
| 4 (low) | Disabled Select without reason | title + i-tip "This driver has one output pair." (DOM assertion) | fixed |
| 5 (low) | Measure in a separate row with Driver settings | Measure + i in the Round-trip latency value cell | fixed |
| 6 (low) | No success-state shot | asio2c-measured-{mirage,light,hc}-{1366x768,1440x900}.png via renderer test-hook preview | fixed with deviation (real-engine shot held in 3513ba1b) |
| 7 | Studio/Hardware ≈ Mirage | already in queue-hold/3513b1b | not in scope (manager) |
| 8 (low) | No 1440 2c shots, no keyboard step | 7 themes at 1440x900 + keyboard step | fixed |
| 9 | Dropout numbers differ between real-device shots | real data | no fix (manager) |

## Tests (real output)
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/asioDevices.test.ts test/recording.test.ts test/popover.test.ts test/uiLibrary.test.ts`: tests 60, pass 60, fail 0 (incl. new "FIX-DAW-ASIO2c row 1: round-trip texts name the open output…").
- Full `npm test`: tests 3872, pass 3869, fail 0, cancelled 0, skipped 3.
- `npm run build`: built (main, preload, renderer) after the last code change.
- Harness `planning/hw.ps1 check planning/app/checks/asio2b-audio-settings.mjs 1366x768`: **107/107 ALL PASS**; `1440x900`: **107/107 ALL PASS**.
- `npm run docs:map`: Generated docs/MAP.md (1717 inventoried files).

## Shots (all in planning/app/shots/, Read)
- asio2c-confirm-<7 themes>-{1366x768,1440x900}.png (read: mirage-1366, hc-1366, light-1440)
- asio2c-measured-{mirage,light,hc}-{1366x768,1440x900}.png (read: mirage-1366)
- asio2b-asio-rows-<7 themes>-<size>.png (read: mirage-1366 before/after alignment fix, light-1366, pink-1440), asio2b-asio-mirage-1366x768.png
- asio2c-roundtrip-<7 themes>-{1366x768,1440x900}.png refreshed.
Observed: confirm floats over the no-loopback notice (expected for a popover); all themes readable, focus ring on Cancel visible in HC/Light.

## Codex decisions
- Inline confirm = existing shared `Popover` extended (no one-off control, no new component).
- Focus starts on Cancel in the confirm (safest: Enter does not play a sound by accident).
- Mouse-click harness step does not assert focus (programmatic focus has no focus events without DevTools focus emulation); the keyboard step asserts it with emulation.

## Not done / follow-ups
- planning/queue-hold/3513ba1b-POLISH-roundtrip-loopback-shot.md: real-engine loopback success shot (needs `audio:debugNull` loopbackDelayFrames), and keeping focus in the dialog while "Measuring…" disables the trigger.

## Commits
- 5869f4ba cp1-7 (code, harness, shots)
- final commit: help, report, MAP, STATE (see CODEX-LOG)
