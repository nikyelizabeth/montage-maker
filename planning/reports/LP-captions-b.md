# LP-captions-b report
Agent: claude
Result: partial (inspector, overlay component and chunk feeder done and tested; live audio capture feed and compositing into the program frame not wired)

## What
- `src/renderer/src/components/live/CaptionsPanel.tsx`: `CaptionsPanel` (opt-in switch off by default; when on: status badge with honest refusal text, language, mute, hide, size, position, background box, Undo style), `useCaptionStyleHistory` (bounded undo stack for style edits), `CaptionOverlay` (cue text as React text nodes, hidden wins, empty when inactive), `LiveCaptionsSection` (session-only prefs, mounted in `LiveWorkspace` after Chat). The model is reported "not installed" because no verified speech model is registered, so no fake cues.
- `src/main/live/captionService.ts`: `CaptionChunkFeeder` serialises chunk transcription, drops chunks that arrive while one is running, ignores chunks after `stop()` (Stop/lock clears).
- `test/live-captions-ui.test.tsx` (5 tests).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-captions-ui.test.tsx test/live-captions.test.ts`: tests 12, pass 12, fail 0.
- `npm run typecheck`: clean.
- `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/live-captions-ui.test.tsx`: tests 118, pass 118, fail 0.
- `npm run docs:map`: regenerated. Full npm test / build not run (no known last-of-stage claim).
- Harness paused: no app screenshots. No new exposed commands, no IPC, no DECOY_PASS change.

## Not done
- Audio chunk capture from the program mix into `CaptionChunkFeeder.push`, and drawing `CaptionOverlay` over the program canvas (needs the model pack + IPC; neither exists yet). Settings persistence of prefs/style (deliberately session-only for now).
- UIREVIEW not queued: no on-screen overlay is visible yet; queue it when the overlay is composited.
- Platform caption track and translation stay deferred per manager decisions.
