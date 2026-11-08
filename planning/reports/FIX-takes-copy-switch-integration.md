Task: FIX-takes-copy-switch-integration
Result: partial
Commit: e9a4837
Derived file copy helper encrypts and verifies a copy, persists a checkpoint, checks source and ciphertext again before switching, and preserves the original. Focused resume/key/source-change test and typecheck pass. Full suite had one audio-pump temp cleanup failure; that case passed in isolation.
Codex decision: the encrypted part file is handled by the existing verified-copy primitive. A caller must own and serialize the destination and provide an idempotent durable reference switch. Production integration, raw takes, deferred unlock, peak cleanup and confirmed removal remain open in 3391g.
