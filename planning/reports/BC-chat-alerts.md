# BC-chat-alerts report
Agent: claude
Result: partial

## Checkpoint 1: audit
- Secure storage seam: `src/main/liveCredentials.ts` (OS-sealed via `platform.sealText`, main only, refuses plain-text fallback). The broker reuses it with ids `chat-<provider>`.
- Qualifying platforms: none in-session. Every major chat service needs app registration, a shipped client ID/secret or a paid tier, so each stays in `planning/replan/proposed-tasks/1.7.1-next/90-DEFERRED.md` ("Platform chat / OAuth that need owner") with the interface preserved (`ChatAdapter`). No adapter is registered; the broker ships with an empty adapter list.

## Checkpoint 2 (done in part)
Touched: `src/shared/live/chatEvents.ts` (new), `src/main/liveChat.ts` (new), `test/live-chat.test.ts` (new), `docs/help/live/chat.md` (new).
- Sanitizer: plain text only, tags/entities/hidden+bidi characters removed, URLs become inert `[link: host]`, size caps, id/kind whitelist, unknown fields dropped, cyclic/oversized input rejected.
- Buffer: bounded history, per-second rate limit, duplicate-id drop. Moderation by name/word.
- Broker: connect only on explicit call, token from sealed store, fixed error text (never provider text), revoke = disconnect + provider revoke + delete token, reset on profile switch, no reference to the broadcast sink (chat drop cannot stop RTMP).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-chat.test.ts`: tests 10, pass 10, fail 0.
- `npm run typecheck`: clean (tsc --noEmit, no errors).
- Full `npm test` and `npm run build`: NOT run (task not finished).
- Real OAuth: untested (no OWNER-PRESENT, and no qualifying provider).

## Not done
- IPC channel wiring in `src/main/index.ts` / `createLiveHandlers` behind the liveStudio flag (not in this commit; broker is not yet reachable from the app).
- Overlay/alerts UI glue and harness screenshots.
- Help page is not yet registered in the help index/offline pages (`docs/help/live/README.md`, generated offline help).
- Final full test + build.
Follow-up queued: `planning/queue/1210a-BC-chat-alerts-wiring.md`.
