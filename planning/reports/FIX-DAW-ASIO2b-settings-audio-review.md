# FIX-DAW-ASIO2b-settings-audio-review

Agent: claude-opus
Result: done
Id: FIX-DAW-ASIO2b-settings-audio-review (queue/3513b1a), single fix round after UIREVIEW-DAW-ASIO2b-settings-audio. No new UIREVIEW (review-loop cap); manager signs off. Remaining polish: planning/queue-hold/3513b1b-POLISH-audio-setup-v5.md.

Journey status: no journey stage changed or regressed. Music studio > Audio device setup still opens from Command Search, lists/opens the device, keeps every setting; same engine requests and saved values (UI-only change).

## What / why
Fixes the 4 medium + 9 low differences of the UI review (planning/reports/UIREVIEW-DAW-ASIO2b-settings-audio.md) plus the keyboard check (row 14).
Touched modules: renderer music components (AudioDeviceSetup.tsx; MidiInputsSetup.tsx, MidiOutputsSetup.tsx, see Deviations), styles.css (audio block only, see Deviations), harness planning/app/checks/asio2b-audio-settings.mjs, help docs/help/music/devices.md (+ images). Shared library reused: Select, Button, Notice (warn), ErrorNotice, Checkbox, components/InfoTip (the app's existing explanation-button pattern). No new shared pattern, no new command, no IPC/engine/saved-format change.

## Difference table
| row | before | after | status |
|---|---|---|---|
| 1 Duplicate heading | dialog title "Audio device setup" + in-body h2 "Audio Device Setup" | in-body h2 removed (dialog title lives in App.tsx, outside Owns, kept); Refresh devices moved to the status row | fixed; harness: one h1/h2 = ["Audio device setup"] |
| 2 Explanation paragraphs | 6 paragraphs in the body | behind "i" InfoTip buttons: Preview conversion quality, Recording buffer, Test tone, MIDI inputs (incl. "MIDI recording controls are not available yet…"), MIDI outputs (incl. "Connections are remembered…"); also in docs/help/music/devices.md "Explanations in the setup window" | fixed; harness: 7 moved texts absent from body, 5 tips present |
| 3 Shared controls | raw select x5, raw buttons (Refresh, Test tone, MIDI x6, Copy, test hooks) | shared Select (Driver, Output, Input, Sample rate, Buffer size; Preview quality + Recording buffer already were) and Button everywhere; ids/testids kept; disabled ASIO option kept | fixed; harness: 0 raw select, 0 raw button; disabled Recording buffer visibly greyed in all 14 dialog shots |
| 4 Notice severity | adaptation + ASIO fallback in the pink error band | shared Notice tone warn (amber, ⚠) for buffer/rate adaptation, sample-rate change, recording-buffer notes, ASIO fallback; ErrorNotice only for real failures | fixed; harness: 0 non-alert notices in error tone; fallback has ui-tone-warn; readable in HC (shot read) |
| 5 Use WASAPI placement | inline in the sentence, wrapping | own column at the end of the notice row | fixed; harness: button not inside notice, left edge >= notice right; no wrap at 1366/1440 (shots read) |
| 6 Status line | bordered input look-alike | plain status text with a green dot when open, Refresh devices on the same row | fixed; harness border 0px |
| 7 Initial focus | Refresh devices focused + tooltip open | focus on Driver select (component focuses it inside a dialog; Dialog keeps it) | fixed; harness: activeElement = audio-driver, 0 visible tooltips |
| 8 Test tone row | meters wrapped at 1440 | grid [Test tone + i][Output][Input] | fixed; harness: tops 600/601/601 in all themes, both sizes |
| 9 Ellipsis | review saw "..." | DOM text is "Driver settings…" (U+2026, already in source); Inter renders the glyph close to three dots | no change needed; harness text check "Driver settings…" passes |
| 10 Studio/Hardware | shots looked like Mirage | theme is applied (harness reads dataset + tokens): mirage --panel #171a21 dialog rgb(23,26,33); studio #16181d rgb(22,24,29); hardware #14161a rgb(20,22,26). Studio/Hardware intentionally share Mirage's dialog palette with slightly darker panels; the difference is in other surfaces | recorded (no harness bug); harness asserts skin per theme |
| 11 Evidence gap | ASIO rows only on test page | product dialog cannot take the Preview hook without App.tsx/preload changes that would expose a test hook path in the product (outside Owns; safest = not done). Added DOM assertion: Driver option "ASIO (not available in this build (ASIO is enabled in internal builds only))" exists and is disabled | partially fixed; MISSING: ASIO state shot inside the real dialog (reason above) |
| 12 Dropouts per minute | "—" vs "0" | harness waits for the first reading before shots | fixed; all 28 new shots show 0 |
| 13 Long labels | "Input device (list only; monitor off)", "Input (monitor off)" | "Input device" / "Input"; qualifier as tooltip (title) on the select and meter | fixed; harness label + title check |
| 14 Keyboard | not checked | real CDP Tab x40: every stop inside the dialog with a visible focus ring; Esc closes | fixed (check), with one finding: after Esc focus lands on body because the dialog was opened from Command Search, whose input no longer exists (CommandSearch.tsx/App.tsx, outside Owns) -> queue-hold |

## Shots read (by me)
New run, all in planning/app/shots/: asio2b-wasapi-<theme>-<size>.png, asio2b-asio-<theme>-<size>.png, asio2b-asio-rows-<theme>-<size>.png for 7 themes x 1366x768 + 1440x900 (42 files). Read: wasapi mirage/hc/light/studio 1366, wasapi pink/gray 1440, asio mirage/light 1366, asio-rows hc 1440; the remaining ones are covered by the per-theme harness assertions (same layout, token values printed). Compared with the review's old shots: one title, status text row, amber notices, shared selects, i buttons, one tone row.
Help images: docs/help/music/images/audio-device-setup.png (new, from asio2b-wasapi-mirage-1366x768.png), asio-fallback-notice.png (refreshed from asio2b-asio-mirage-1366x768.png).

## Tests (verbatim summaries)
- npm run typecheck: `> tsc --noEmit` (no errors)
- harness 1366x768 (hw.ps1 check, final run): `60/60 ALL PASS`
- harness 1440x900: `60/60 ALL PASS`
- npm test (full, CSS rule): `ℹ tests 3735 / ℹ pass 3732 / ℹ fail 0 / ℹ cancelled 0 / ℹ skipped 3` (includes test/asioDevices.test.ts)
- npm run build: ok (electron-vite, built in 745ms)
- npm run lint:boundaries: WARN with the same pre-existing items (none in touched files); ratchet ok
- npm run docs:map: regenerated (docs:map:check was stale before)
A first 1366 run had 59/60: the "no tooltip" check counted a hidden zero-size role=tooltip node; the check now counts only visible tooltips (0).

## Deviations (outside Owns, minimal)
- src/renderer/src/components/music/MidiInputsSetup.tsx, MidiOutputsSetup.tsx: task rows 2/3 name their paragraphs and buttons; texts moved into InfoTip, buttons -> shared Button. Same handlers, same testids.
- src/renderer/src/styles.css (audio block only): removed the bordered status box and the error-like .mu-audio-warn/.mu-audio-error rules (now unused); added layout rules for status row, notice row, field + i, tone grid, MIDI button gap. Tokens only.
- docs/MAP.md regenerated.
Codex decision: used the existing InfoTip ("i") rather than a new "?" control (no new one-off; it is the app's shared explanation button).

## Not done / follow-up (queue-hold, no new review)
planning/queue-hold/3513b1b-POLISH-audio-setup-v5.md: focus return after Esc when opened from Command Search; ASIO preview inside the real dialog (needs a gated renderer test-hook flag); Studio/Hardware dialog identity if the manager wants it visible.

Manager: delete — none.
