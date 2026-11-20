# Task

Status: done
Model: opus
Agents: claude-opus,claude
Id: AI-endpoints
Release: 1.6.18
Lane: A
Size: medium
Depends: AI-credentials
Owns: src/main/ai/llamaServer.ts (endpoint policy hooks), src/main/ai/cloud.ts (base URL cleaner / SSRF), src/main/ai/endpointPolicy.ts (new if needed), src/main/localServiceAuth.ts (call sites), test/cloud.test.ts, test/llama.test.ts, test/localServiceAuth.test.ts, planning/reports/AI-endpoints.md
Must-not-touch: native RT audio thread, runner/release scripts, unrelated renderer chrome
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/cloud.test.ts test/llama.test.ts test/localServiceAuth.test.ts; full npm test + npm run build before last commit
Patent: none known

## Goal
LA-3 / AI-P: HTTPS cloud + narrow loopback-only local SSRF policy for custom endpoints. Explicit user opt-in before any network call. Reuse L1 loopback bearer + L7 URL cleaner.

## Manager decisions
- Lane A (SSRF / network policy = security-sensitive).
- No automatic discovery probes beyond opt-in â€œTest connectionâ€.
- Custom endpoints must fail closed on non-https (cloud) and non-loopback (local).

## Checkpoints
1. Audit current URL cleaner + llama loopback auth; list gaps vs SSRF-safe custom endpoints. Done when listed in report.
2. Implement shared endpoint policy; fixtures for reject SSRF / accept https + loopback; no network without opt-in flag in API. Done when targeted tests pass quoted.
3. Commit + report `planning/reports/AI-endpoints.md`.

## Security
- No network without explicit user opt-in. Keys never in URLs/logs. Protected refusal labels unchanged.
