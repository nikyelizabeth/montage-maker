Task: FIX-engine-rebuild-completion
Result: done

Changes: AudioEngineSession publishes a successful rebuild count only after graph, inserts, loop and position restoration finish. A failed restore leaves the completion count unchanged and reports the failure. Added deterministic deferred-reply regression coverage.

Commits: 198af21 - 1.6.6 fix: publish engine rebuild completion after transport restoration (Codex).

Checks: typecheck and build passed; full npm test 2168 passed, 1 skipped; native 39/39 passed sequentially, including real WASAPI open/tone/unplug and stopped-position restart. Initial concurrent validation had a device enumeration refusal and one protected-audio test-process failure; targeted protected tests 4/4 and both complete sequential reruns passed. No checks were weakened.

Codex decision: Treat rebuilds as successful completed restorations, not graph submissions. Keep the production transport stopped on restart as before.

In-app checks: none; service control completion semantics only.
Manual checks needed: none for this change.

