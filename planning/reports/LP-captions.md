# LP-captions report
Agent: claude
Result: partial (logic + service + tests done; renderer overlay/inspector not built — follow-up LP-captions-b)

## What
Live captions core per docs/spec/live-captions.md, behind `liveStudio`, nothing in exposed-commands.json, no IPC added (so nothing new near DECOY_PASS).
- `src/shared/live/captions.ts` (pure): `CaptionLivePrefs` (opt-in never inferred), start gate `captionStartRefusal` (locked > protected > not-opted-in > model-missing > muted) with honest messages, bounded cue ring, `visibleCaptionCues` (hidden wins), `stopCaptions`, `normalizeCaptionStyle` (TextStyle subset, JSON round-trip stable), `sanitizeCaptionText` (reuses `sanitizeChatText`; drops whole cue if it looks like rtmp/srt URL, `live_<id>_<key>`, key-like groups or "stream key").
- `src/main/live/captionService.ts`: `CaptionService` with injected deps; uses the existing `Transcriber` hook (WhisperHost) — no second AI bus; no network/model download here (downloads stay in the model manager after opt-in). Rechecks lock/protected/mute on every chunk; protected or lock mid-session stops and clears; Stop aborts and clears.
- `test/live-captions.test.ts` (7 tests): opt-in refuse (no transcriber call), model-missing/protected/locked/muted order, offline local path + key-drop + Stop clears, protected mid-session, mute/hide win, style round-trip, prefs/sanitizer.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-captions.test.ts`: tests 7, pass 7, fail 0.
- `npm run typecheck`: clean. `npm run lint:boundaries`: no new violations from these files. `npm run docs:map`: regenerated.
- Full npm test / build not run (not the last A feature of the stage as far as known; harness paused).

## Not done (follow-up LP-captions-b, UI)
- Caption overlay + inspector in `src/renderer/src/components/live/` (needs shared UI components, qaUi/shortcut/automation tests, UIREVIEW). Chunked audio capture feeding `CaptionService.feed` and burned-in compositing into the program frame.
- Platform caption track: not implemented; no existing supported path was found without new cloud accounts.
- Translation: not implemented (cloud text refine only via CloudClient after opt-in; deferred).
- Patent/STT note: whisper.cpp (MIT) + OpenAI Whisper weights (MIT), already pinned in models.ts; no new codec/model added.
- Harness paused: no app screenshots.
