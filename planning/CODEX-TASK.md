## STATE (updated 2026-11-11T12:00 by claude-opus)
Last commit: e02e026b (before this task)
Done: cp1-cp7 (code + harness 107/107 at 1366x768 and 1440x900; committing now)
Next action: cp8 help page docs/help/music/devices.md + images, then cp9 report, full npm test, MAP, final commit.
Failing: none
Files in progress (uncommitted): AudioDeviceSetup.tsx, roundTripText.ts, ui/Popup.tsx, styles.css (.mu-audio-*), test/asioDevices.test.ts, asio2b-audio-settings.mjs, shots

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-DAW-ASIO2c-settings-audio-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-ASIO2c-settings-audio
Owns: src/renderer/src/components/music/AudioDeviceSetup.tsx, src/renderer/src/styles.css (audio block only: .mu-audio-*), planning/app/checks/asio2b-audio-settings.mjs, docs/help/music/devices.md (+ docs/help/music/images/), planning/reports
Must-not-touch: native/, src/main/, src/shared/ protocol, planning/reports/fidelity/SIGNOFF.md, any baseline
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/asioDevices.test.ts test/recording.test.ts; full npm test once before the last commit (CSS change, manager rule 2026-11-10 00:50); harness `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/asio2b-audio-settings.mjs 1366x768` (+ 1440x900)

# Goal
This is the single fix round for planning/reports/UIREVIEW-DAW-ASIO2c-settings-audio.md (review-loop cap 2026-11-10 04:20: no second UIREVIEW; anything left goes to queue-hold). Screen: Music studio â€º Audio device setup (Settings â€º Audio).

## Platform fit
- Reuses: shared Select, Button, InfoTip, Notice, and an existing shared confirm/popover component (docs/design-system/). If none fits an inline confirm, add it to the library first and do not build a one-off.
- Registers: nothing new (in-dialog secondary action, no command).
- Specialised: none.
- New shared pattern?: only if the library has no inline confirm (then document it in docs/design-system/).

## Checkpoints
1. Row 1 (medium): the Measure tip, the confirm text (cp2) and the no-loopback notice name the output that is actually open. "output 1" for WASAPI and the ASIO pair starting at 0, "output N" for an ASIO pair starting at N-1 (e.g. "Connect output 3 to input 1â€¦"). Use the pair label already computed in `pairs`/`outStart`. Done when a small pure helper (or the existing view logic) is covered by a test for start 0 and start 2, and a harness DOM assertion checks the tip text for the open pair.
2. Row 2 (medium): make the "â€¦" truthful. Clicking "Measure round tripâ€¦" opens a small shared confirm/popover ("Connect output N to input 1 with a cable and turn monitoring off. A short click plays on output N." [Measure] [Cancel]). Measuring starts only from its Measure button. Esc/Cancel plays nothing. Keep the button secondary-tier and keep the i-tip. Done when a harness check shows that opening the confirm plays nothing (no measurement call), Cancel closes it, and Measure runs it. Shoot the confirm open in all 7 themes at 1366x768, then Read the images.
3. Row 3 (medium): "Output channels" stops being a full-width label-above Select under the label-left facts. Either place it as a normal-width field in the 2-column grid next to/under "Input channels", or show it in the facts list as `<dt>Output channels</dt><dd><Select â€¦/></dd>` with a compact width. Done when the asio-rows shots show Input channels and Output channels aligned in one pattern and the Select no wider than the other single fields (e.g. Buffer size).
4. Row 4 (low): the disabled Output channels Select explains itself (InfoTip or title: "This driver has one output pair."). Done when a DOM assertion finds the reason text.
5. Row 5 (low): move the Measure button (with its i-tip) directly after the Round-trip latency row, or into that row's `<dd>`, so the action sits next to its value. Driver settingsâ€¦ stays where it is. Done when the 2c and asio-rows shots show Measure adjacent to "Round-trip latency".
6. Row 6 (low): add one harness shot of the success state, "Measured: X ms (date)", using the null device test-hook loopback cable (`openNullDevice.loopbackDelayFrames`, `--test-hooks` only) on the test page, in Mirage + Light + HC. Done when the shot exists and is Read.
7. Row 8 (low): shoot the 2c rows at 1440x900 as well (7 themes), and add a keyboard step: Tab reaches Measure round tripâ€¦ and its i-tip, Enter opens the confirm, Esc closes it. Done when the harness passes at both sizes and the shots are Read.
8. Help: update docs/help/music/devices.md (cable instruction, the confirm step, output N for ASIO pairs) and refresh its images (`npm run help:shot -- <shot> <docs/help/music/images/x.png>`).
9. Final: Read every new shot, then write planning/reports/FIX-DAW-ASIO2c-settings-audio-review.md with the difference table (row | before | after | fixed/MISSING-with-reason). Run full npm test + build before the last commit, regenerate the MAP (`npm run docs:map`), commit, and set Status: done. Leftovers go to planning/queue-hold/ (visual polish v5), with no new UIREVIEW.

## Manager decisions (made by the reviewer, 2026-11-11)
- Row 2: chose an inline confirm over dropping the ellipsis, because the action sends sound to the speakers and the cable requirement must be seen before it plays (safest option).
- Row 7 (Studio/Hardware identical to Mirage) is already in queue-hold/3513b1b, so it is not repeated here. Row 9 (dropouts/min differ in real-device shots) is real data, so there is no fix.
- No native/protocol change: the impulse already plays on the open pair, so only the UI text must follow it.

Commit rule: one commit per completed checkpoint group, subject ends with `(Claude)`; update STATE in planning/CODEX-TASK.md before each commit.
