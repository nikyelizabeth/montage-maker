## STATE (updated 2026-11-21 by claude)
Last commit: (see git log) BC-chat-alerts-b cp1 chat IPC
Done: cp1 (chat IPC, 3/3), cp2 (ChatPanel + curtain hide + live-chat-overlay.test.tsx 3/3; harness shot NOT taken), cp3 (README link, offline help regenerated, inventory unchanged)
Next action: cp4 full npm test + build, then report (planning/reports/BC-chat-alerts-b.md, CODEX-REPORT.md, CODEX-LOG line, Status done).
Failing: none
Files in progress (uncommitted): none after cp1 commit

# Task

Status: ready
Id: BC-chat-alerts-b
Release: 1.7.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: BC-chat-alerts
Owns: src/main/index.ts (chat IPC wiring only); src/main/liveHandlers*; src/shared/ipc live channel list; src/renderer/src/components/live/ (chat overlay panel); docs/help/live/README.md + chat.md; generated offline help; test/live-chat*.test.ts
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; purchases; shipped app-client secrets; paid API tiers; docs/automation/exposed-commands.json; OWNER-PRESENT; QUIET
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-chat*.test.ts; full npm test + build before final
Patent: A-E user-initiated only

# Goal
Finish BC-chat-alerts: reach the already-built broker (`src/main/liveChat.ts`) from the app, dark behind `liveStudio`, and show sanitized events in an overlay.

# Checkpoints
1. IPC channels (providers, connect, disconnect, revoke, moderation, history, event push) registered in the live handler set with the flag check; renderer receives only `ChatEvent`. Done when a handler test shows flag-off refusal and no token field in any reply.
2. Overlay/alerts panel in the Live workspace using shared components; privacy curtain hides it; chat disconnect leaves the broadcast sink untouched. Done when a harness shot is taken and a unit test proves the overlay renders event text as text.
3. Register help `chat.md` in the live help index, regenerate offline help, add the row to the UI feature inventory (`npm run ui:inventory`). Done when help tests pass.
4. Final full `npm test` + `npm run build`; report.

# Manager decisions
- No adapter is registered: every candidate platform needs app registration/secret/paid tier (see 90-DEFERRED). The panel shows "No chat service connected" with the interface kept.
- Chat never auto-connects at Go Live.
