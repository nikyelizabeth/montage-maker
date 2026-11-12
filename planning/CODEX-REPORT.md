# DAW-E3d-sandboxed-slot-staging: sandboxed plugin slots run from a staged copy

Agent: claude-opus
Result: partial

Journey: sandboxed effect on a track now works in-app end to end (was launch-failed since E3c2); sandboxed hosted instrument starts, crash/Re-enable work, but live audio is not yet proven (master meter 0) -> 3530cab. No stage regressed.

Full report: planning/reports/DAW-E3d-sandboxed-slot-staging.md

- Main stages host + plugin into <userData>\plugin-slots\<16 hex> (scanner caps, 4 GB budget, sweep per service start, delete only on explicit refusal); service checks the stage via --plugin-stage-root, pins, grants the container RX on the stage only, launches the staged host hash-checked at every start; StageLease deletes it when slot + renders are gone. Service fills profile env vars (AppContainer CreateProcess 203 otherwise).
- Launch failures carry a fixed detail token -> plain words.
- senior-engineer (Sonnet): proceed with changes; blockers taken.
- Tests: typecheck ok; pluginSlotService native 5/5 (new sandboxed case); relay/protocol pass; npm test 3975 / 3972 pass / 0 fail; test:native 97 / 95 pass / 0 fail; build ok; MAP current.
- In-app: harness:inserts 15/15; harness:instrument 18/19 (meter check fails -> 3530cab).
- Follow-up: planning/queue/3530cab-DAW-E3e-live-hosted-instrument-audible.md.
