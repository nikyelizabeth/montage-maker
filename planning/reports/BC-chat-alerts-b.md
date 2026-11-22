# BC-chat-alerts-b
Agent: claude
Result: done (one gap: no harness screenshot, see Not done)

## What
Wired the existing chat broker (`src/main/liveChat.ts`) into the app, dark behind `liveStudio`.
- `src/main/liveIpc.ts`: 6 channels `live:chat-providers|connect|disconnect|revoke|moderation-set|history`. All call `gate()` (flag off = refusal). Connect and revoke need `userInitiated === true`. Provider ids are validated, moderation lists are length-capped. Replies carry provider id/label/connected and `ChatEvent` values only, never a token.
- `src/main/index.ts`: broker created with `adapters: []` (every candidate platform needs an app secret or paid tier; deferred). `onEvent` pushes `live:chat-event`. Nothing connects at Go Live or startup. `src/main/windows.ts`: delivery entry `live:chat-event` -> editor.
- `src/preload/index.ts`, `src/renderer/src/store/liveService.ts`: typed passthroughs and `onChatEvent`.
- `src/renderer/src/components/live/ChatPanel.tsx` (mounted in LiveWorkspace after BroadcastPanel): shows "No chat service connected", the provider list when present, events as text nodes; renders nothing while the privacy curtain is active. No link to the broadcast sink.
- Help: `docs/help/live/README.md` links `chat.md`; offline help regenerated.

## Tests (real output)
- `test/live-chat-ipc.test.ts`: 3/3 (flag-off refusal, click required, no token in any reply).
- `test/live-chat-overlay.test.tsx`: 3/3 (script/img text escaped, alert kind+amount, curtain renders nothing).
- Full `npm test`: tests 6804, pass 6792, fail 0. First run had 1 failure (`windows.test.ts` "every channel the main process sends has a delivery entry"), fixed by the `windows.ts` entry, then green.
- `npm run typecheck` clean; `npm run build` OK. `npm run ui:inventory`: no missing items (fixture unchanged; panel adds no command).

## Not done
- Harness screenshot of the panel not taken (no adapter, so the panel only shows the empty state; unit tests cover render and curtain). Follow-up when an adapter lands.
- Pre-existing dirty files from other work (HEALTH.md, journeys results, planning shots) were left uncommitted.

## Decisions
- No adapter registered (per Manager decisions). Chat events go to the editor window only.
