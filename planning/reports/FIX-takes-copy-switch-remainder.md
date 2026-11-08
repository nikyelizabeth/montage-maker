Task: FIX-takes-copy-switch-remainder
Result: partial
Commits: bfda694
Changes: project and profile protection changes now refuse during a take, its start/finalization, or recovery export. Rec start, normal stop and recovery export are excluded during protection changes.
Codex decision: refuse protection changes during recording so user can stop and finish the take normally. Domain-aware protected reader and copy/switch are still required. Preserve originals.
Checks: typecheck passed, 15/15 focused recording tests passed. No in-app checks.
Follow-up: 3391f. Release gate remains closed.
