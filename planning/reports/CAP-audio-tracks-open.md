# CAP-audio-tracks-open
Agent: Claude
Result: partial (cp1, cp2 done; cp3 on-screen button + screenshots deferred)

- Commits: ff4d932c4 (lanes for Video/Music Studio), 8ef7d83c2 (IPC `capture:audio-open` + preload `audioOpen`).
- Tests: capture tests 20/20; full `npm test`: tests 6541, pass 6530, fail 0, skipped 11; `npm run build` succeeded.
- Not done: renderer Open button and harness screenshots. No capture Library UI exists (CaptureRecordPanel has no list of finished captures); a one-off list would break the shared-component rule. Help page already says the button is not connected yet, so it is truthful.
- Follow-up: planning/queue/CAP-audio-tracks-openb-library-button.md (queue prefix unknown, name sorts late; the manager may rename).
- Codex decision: no fake UI; kept the feature flag-gated.
