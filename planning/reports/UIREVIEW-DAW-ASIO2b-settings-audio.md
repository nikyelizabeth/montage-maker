# UIREVIEW-DAW-ASIO2b-settings-audio

Agent: claude-opus (independent reviewer; did not build this screen)
Result: done
Verdict: **FAIL** (0 high, 4 medium, 9 low). One fix task queued: `planning/queue/3513b1a-FIX-DAW-ASIO2b-settings-audio-review.md`.

Journey status: no journey changed (review only, no product code touched).

## Scope and evidence
Screen: Music studio › Audio device setup (Settings › Audio) after DAW-ASIO2/2b. No mockup board exists; judged against docs/spec/ux-guidelines.md (Dialogs, Notifications, Tooltips, Accessibility, visual identity), CURRENT-RULES standing owner rules (menu row, honest UI, help text out of the way 2026-11-08 02:29, tokens/shared components 2026-11-07 05:05, all-themes gate 2026-11-09 15:03, priority tiers 2026-11-08 18:07).

Read myself, all 42 shots in `planning/app/shots/`:
- `asio2b-wasapi-<mirage|studio|hardware|light|gray|pink|hc>-<1366x768|1440x900>.png` (14): the real dialog over the Music studio, WASAPI, real device.
- `asio2b-asio-<theme>-<size>.png` (14) and `asio2b-asio-rows-<theme>-<size>.png` (14): the audio test page with the test-hook "Preview ASIO state" (fallback notice + Use WASAPI, Driver settings..., channel rows).

No new shots were needed for the verdict; missing evidence is listed as rows 10-11 and goes into the fix task.

## What passes
- Honest UI: Round-trip latency shows "not measured" and there is no "Measure round trip" button yet (deferred to 3513ba). No control that does nothing. Simulate unplug/replug and Preview ASIO state appear only on the test page (test hooks), never in the product dialog.
- Priority tiers: Driver settings... is a Secondary button placed below the facts, shown only for an open ASIO driver (absent in all 14 WASAPI shots). OK.
- Menu row: present (File Edit View Media AI Tools Window Help) above every dialog shot. The test page has none; it is not a product screen.
- All-themes readability: text, muted text ("also recordable: Input 2"), notice text, disabled Recording buffer select and meter outlines are readable in Mirage, Studio, Hardware, Light, Gray, Pink and High contrast at both sizes. HC shows white borders on every control. No clipped or invisible control.
- Channel rows use the same label/value facts layout as the latency rows. Values are clear ("Output 1 + Output 2 (in use)", "Input 1 (first input)").
- 1366x768: the dialog fits inside the work area, scrolls internally, the close button and the first block of settings are visible without scrolling.
- No duplicate on-screen controls for the same command. "Refresh devices" (audio) and "Refresh MIDI devices" are different scopes and say so.

## Differences

| # | element | expected | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Dialog heading | One title (dialog title), sentence case like the rest of Settings | "Audio device setup" (dialog title) and directly below it "Audio Device Setup" (section heading, Title Case) | Duplicate heading, inconsistent casing; wastes a row at 1366x768 | medium |
| 2 | Explanation paragraphs in the working UI | Owner 2026-11-08 02:29: no explanation paragraphs; explanations behind a "?" popover / tooltip / help page | Full paragraphs: "Applies to live playback of files whose sample rate differs ... always use Highest."; "While a track is armed or monitoring (never during a take) the device switches to this size, then returns ..."; Test tone "Low level, fades in and out, stops by itself after 3 seconds."; MIDI Inputs/Outputs paragraphs; "MIDI recording controls are not available yet ..." | Long help text permanently in the dialog; pushes Test tone and channel rows below the fold at 1366x768 | medium |
| 3 | Form controls | Shared Select / Button from the design system (docs/design-system/), tokens for focus/hover | Driver, Output, Input, Sample rate, Buffer size, Preview conversion quality, Recording buffer are raw native `<select>` (OS chevron); Refresh/Test tone/Driver settings/Use WASAPI/MIDI buttons are raw buttons styled per view | One-off controls; native select popups ignore themes; builder already noted this as out of scope for 3513b | medium |
| 4 | Notice severity | One severity language (ux-guidelines Notifications): warning/info tone for "we adapted, your choice is kept"; error tone only for failures | Buffer notice ("does not offer a 512-frame buffer; using 480 frames. Your saved choice is kept.") and ASIO fallback notice both use the strong pink/red error band with accent bar | Informational adaptation looks like an error in every theme | medium |
| 5 | "Use WASAPI" action in the fallback notice | Action aligned at the end of the notice (or its own row), not inside the sentence | Button sits inline after "next time." and wraps onto the second text line at both 1366 and 1440 | Awkward wrap; button baseline misaligned with text | low |
| 6 | Status line "Open: 48000 Hz, 480 frames" | Read-only status styled as status text/chip | Rendered in a full-width bordered box with the accent border, looks like an editable text field | Look-alike of an input | low |
| 7 | Dialog initial focus | Focus enters the dialog's first field or the dialog itself; tooltips only on hover/explicit keyboard focus by the user | On open, focus ring sits on "Refresh devices" and its tooltip "List the devices again" is open, covering the right end of the status box (all 14 dialog shots) | Tooltip overlaps content on open | low |
| 8 | Test tone row at 1440x900 | Test tone, Output meter and Input meter on one row (as on the test page) | In the dialog at 1440x900, "Input (monitor off)" and its meter wrap to their own line under Test tone; Output meter stays right of the sentence | Inconsistent wrap; meters not aligned | low |
| 9 | Ellipsis | Typographic "…" for commands that open more UI (task text and other menus use "…") | "Driver settings..." with three ASCII dots | Typography | low |
| 10 | Studio and Hardware themes in the dialog | Visible theme identity (skin) in the dialog chrome | asio2b-wasapi-studio/hardware shots are pixel-alike to Mirage at both sizes (Gray, Pink, Light, HC do differ) | Either these themes intentionally share Mirage dialog tokens, or the theme was not applied before the shot; unverified | low |
| 11 | Evidence: ASIO rows in the real dialog | ASIO fallback notice, Driver settings..., channel rows shown inside the product dialog with studio chrome; Driver list showing "ASIO (not available in this build)" | ASIO rows only on the unthemed test page (page has no studio-skin backgrounds); the closed Driver select never shows the "not available in this build" option text in any shot (DOM assertion only) | Evidence gap, not a product defect | low |
| 12 | Dropouts per minute | Deterministic value in shots | "—" in 41 shots, "0" in asio2b-asio-rows-hc-1440x900 | Shot timing not deterministic | low |
| 13 | Label "Input device (list only; monitor off)" | Short label; qualifier as tooltip/"?" | Parenthetical explanation inside the label (also in "Input (monitor off)" meter label) | Unclear/long label | low |

## Fix task
`planning/queue/3513b1a-FIX-DAW-ASIO2b-settings-audio-review.md` lists rows 1-13 with done-when (re-shoot + Read + compare). Review-loop cap (CURRENT-RULES 2026-11-10 04:20): this is the single fix round; differences left after it go to queue-hold (visual polish v5), not a second review loop.

## Not checked (no evidence, no harness run in this task)
- Keyboard-only traversal / focus trap / Esc in the dialog (no keyboard-walk shots). Added to the fix task as a 1-check item.
- 125/150/200% scale.

## Commits
See CODEX-LOG.md line for this task.
