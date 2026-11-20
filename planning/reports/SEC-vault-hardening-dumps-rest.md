# SEC-vault-hardening-dumps-rest
Agent: Claude
Result: done

All three checkpoints are now covered. No new code this session; verified and closed.

- cp1: 1ce658a47 (suppress/scrub proof for profile processes) plus 5eead2c41 (real main+renderer crash with planted key, scan 0 keys; audio-service crash with planted key, no dump).
- cp2: 1ce658a47, WER ExcludedApplications written at vault start; test reads it back with reg query.
- cp3: 8d40a0826, vault slab keys masked under a per-launch session key and unmasked per operation; slab scan test shows no clear key between operations.

Tests (this session): `node --import ./test/ts-hooks.mjs --test test/vaultSlabWrap.test.ts test/crashDumpKeyProof.test.ts test/crashSetup.test.ts` -> 14 pass, 0 fail.
Earlier typecheck/native results are quoted in commit 5eead2c41 (audioServiceCrashNative 5/5, typecheck clean, build ok); not re-run now.
Not run: plugin host and FFmpeg-wrapper real crashes; they fall under the "no dumps in vault/profile folders" proof, not individual real crashes.
Follow-ups: none.
