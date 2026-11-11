## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) FIX-DAW-ASIO2b-settings-audio-review
Done: 1, 2, 3, 4, 5, 6, 7, 8, 9 (no change needed), 10 (recorded), 11 (partial: DOM assertion; dialog shot not possible within Owns), 12, 13, 14
Next action: none; leftovers in planning/queue-hold/3513b1b-POLISH-audio-setup-v5.md; manager sign-off
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-DAW-ASIO2b-settings-audio-review
Release: 1.6.11
Lane: A
Size: medium
Depends: UIREVIEW-DAW-ASIO2b-settings-audio
Owns: native/audio-service/src/DeviceSession.h, native/audio-service/src/Main.cpp (ASIO paths only), native/audio-service/test/device_test.cpp, src/shared/audioDevices.ts, src/main/audioDevices.ts, src/renderer/src/components/music/AudioDeviceSetup.tsx, src/renderer/src/store/audioDriverSettings.ts, test/asioDevices.test.ts, test/native/audioAsioNative.test.ts, docs/spec/2026-11-09-asio-integration.md, docs/help/music/devices.md (+ images), planning/app/checks, planning/reports
Must-not-touch: WASAPI behaviour (parity), release/publish scripts, saved project format (G4), RtEngine render path, release builds' JUCE_ASIO=0, any baseline, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/asioDevices.test.ts (+ any renderer test that covers AudioDeviceSetup); harness `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/asio2b-audio-settings.mjs` at 1366x768 and 1440x900; full npm test + npm run build before the last commit (CSS/token rule, manager 2026-11-10 00:50)

# Goal
Fix the differences found by UIREVIEW-DAW-ASIO2b-settings-audio (report: planning/reports/UIREVIEW-DAW-ASIO2b-settings-audio.md) in Music studio â€º Audio device setup. No behaviour change: same settings, same engine requests, same saved values. This is the single fix round (review-loop cap, CURRENT-RULES 2026-11-10 04:20): what is left afterwards goes to queue-hold (visual polish v5), not another review.

## Platform fit
- Reuses: shared Select, Button, help "?" popover / tooltip, notice/status components and tokens from docs/design-system/.
- Registers: nothing new (no new commands).
- Specialised: audio device facts list stays specific to this dialog.
- Tests: asio2b-audio-settings harness (31 assertions) must stay green; add assertions for rows 1, 2, 7.
- New shared pattern?: no. If a needed shared control is missing, stop and record it in the report (do not build a one-off).

## Checkpoints (each: re-shoot with the existing harness, Read the new shots yourself, compare with the old shot, fill the table in the report)
1. **Duplicate heading (medium).** Keep one title "Audio device setup" (sentence case). Remove the in-body "Audio Device Setup" heading (or, if the dialog title lives outside Owns, keep the dialog title and drop the in-body one). Move "Refresh devices" to the title row or the status row. Done when: shots show exactly one heading; harness asserts one heading.
2. **Explanation paragraphs (medium).** Owner 2026-11-08 02:29. Move to a "?" popover/tooltip on the related control (or the help page docs/help/music/devices.md): "Applies to live playback ...", "While a track is armed or monitoring ...", Test tone sentence, MIDI Inputs/Outputs paragraphs, "MIDI recording controls are not available yet ...". Status/notice messages stay. Done when: no paragraph longer than one short line remains in the dialog body; each moved text reachable via "?"/tooltip or the help page; harness asserts the "?" exists and the text is gone from the body.
3. **Shared controls (medium).** Replace raw `<select>` (Driver, Output device, Input device, Sample rate, Buffer size, Preview conversion quality, Recording buffer) and raw buttons (Refresh devices, Test tone, Driver settingsâ€¦, Use WASAPI, MIDI Connect/Disconnect/Refresh) with the shared Select/Button. Keep ids/labels/aria so existing tests and the "ASIO (not available in this build)" disabled option still work. Done when: shots in all 7 themes show design-system controls; disabled Recording buffer still visibly disabled; typecheck + asioDevices tests + harness pass.
4. **Notice severity (medium).** Buffer-adaptation notice and ASIO fallback notice use the shared warning/info tone, not the error band. Real failures (device lost, open failed with no fallback) keep the error tone. Done when: shots in all 7 themes show warning tone for both notices and text contrast stays readable (HC included).
5. **Use WASAPI placement (low).** Action button aligned at the end of the notice (or own row), not inside the sentence. Done when: no wrap through the button at 1366 and 1440.
6. **Status line (low).** "Open: 48000 Hz, 480 frames" as status text/chip, not an input-looking bordered box. Done when: shot shows no text-field look-alike.
7. **Initial focus (low).** On open, focus goes to the first field (Driver) or the dialog container; no tooltip open on open. Done when: shots show no tooltip on open; harness asserts document.activeElement on open.
8. **Test tone row wrap (low).** Test tone, Output meter, Input meter laid out consistently at 1366 and 1440 (one row, or a deliberate two-row grid). Done when: both sizes show aligned meters.
9. **Ellipsis (low).** "Driver settingsâ€¦" with "â€¦". Done when: shot + harness text check.
10. **Studio/Hardware themes (low).** Verify the harness applies Studio and Hardware before the shot (compare a token value in the DOM). If they intentionally share Mirage dialog tokens, record that in the report; otherwise fix the harness. Done when: report states which, with the DOM value.
11. **Evidence gap (low).** Add one shot of the real dialog with the ASIO preview state if the dialog can take the test hook without exposing it to users; otherwise record why not. Add a check (DOM text or opened Select listbox shot) showing the "ASIO (not available in this build)" option. Done when: shot/assertion listed in the report.
12. **Deterministic Dropouts per minute (low).** Harness waits for/fixes the same state before every shot so all themes show the same value. Done when: all new shots agree.
13. **Long labels (low).** "Input device (list only; monitor off)" -> "Input device" with the qualifier in a tooltip/"?"; same for "Input (monitor off)". Done when: shots show the short label; tooltip text present.
14. **Keyboard (1 check).** Keyboard-only: Tab through the dialog, focus visible on every control, Esc closes, focus returns to the opener. Done when: harness asserts it at 1366x768.

## Report
planning/reports/FIX-DAW-ASIO2b-settings-audio-review.md: difference table (row | before | after | fixed / MISSING-with-reason), shots read (all 7 themes Ã— 1366x768 and 1440x900), test output verbatim. Update docs/help/music/devices.md (+ images via `npm run help:shot`) where text moved to help. No new UIREVIEW after this fix (cap); manager signs off.

## Manager decisions (made by the reviewer, UIREVIEW-DAW-ASIO2b-settings-audio)
- Verdict FAIL on 4 medium items (1-4); low items are included so the single fix round closes them.
- Help text moves behind "?"/tooltip/help page, never deleted (keep data/meaning, safest option).
- Shared Select/Button are required by CURRENT-RULES 2026-11-07 05:05; if a variant is missing in the library, record it, do not create a one-off.
- No behaviour, saved-value or engine change in this task; 3513ba (round-trip action + channel choice) stays a separate task and builds on the fixed layout.
- If a styles change is unavoidable outside Owns (shared notice/select tokens), use existing classes first; any out-of-Owns edit is listed under Deviations.
