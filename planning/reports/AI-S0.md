Task: AI-S0 · Result: partial (all of S0 that has code to hook into is done; three hook sites don't exist yet)

Changes:
- `src/main/securityLog.ts`: 10 new kinds (model-download/verified/removed, index-worker-start/kill, assistant-start/end, ops-assistant, ops-index, cloud-consent); `RATE_LIMITED` + 60 s folding of identical events in `append` and `addPending`.
- `src/main/models/manager.ts`: optional `onEvent` hook (download start, verified, removed).
- `src/main/opsApproval.ts`: optional `onRedeem(source)` called on a successful redeem.
- `src/main/index.ts`: wires both hooks to `logSecurityEvent`.
- `src/renderer/src/components/SecurityExtras.tsx`: readable labels for the new kinds.
- `test/securityLogAi.test.ts`: new (vocabulary, no free text, folding, non-folding).
- `docs/SECURITY.md` (paragraph: not an OS sandbox, loopback LLM server), `docs/HANDOFF.md`, `docs/CHECKLIST.md`.

Commits: 154a4dc AI: S0: security-log kinds with rate limiting

Checks: `npm run typecheck` clean. `securityLogAi.test.ts` + `securityPolicy.test.ts`: 9 pass, 0 fail. Full `npm test` / build not run (not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- No index worker, assistant session or cloud code exists yet, so the kinds `index-worker-start/kill`, `assistant-start/end`, `cloud-consent` are defined, labelled and tested but not emitted. The tasks that create those (I2/L2/L7) must call `logSecurityEvent(kind)`. Not added to the plan's "Changes during build" section.
- Events are only written when an app lock is configured (existing `logSecurityEvent` behaviour).

In-app checks: none (no UI behaviour beyond label text).

Manual checks needed: none.
