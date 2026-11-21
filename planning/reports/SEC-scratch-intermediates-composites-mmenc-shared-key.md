# SEC-scratch-intermediates-composites-mmenc-shared-key
Agent: Claude
Result: waiting (cp1 done; cp2-4 need the rebuilt FFmpeg, which the manager builds)

## Done (cp1)
- `scripts/ffmpeg/patches/mmencproto.c`: opt-in shared-key READ mode. Active only when the environment has `MM_MMENC_SHARED_KEYFD` and an `mmenc:` open has no `-mmenc_keyfd`. One 32-byte per-run domain key is read once from the inherited pipe (closed at once, zeroed by `atexit`). Per-file key = HKDF-SHA256(domain key, salt = header file id, info "mm-file-v2"), computed with CNG HMAC, same as `fileKey()`. Allowed-path set from `MM_MMENC_SHARED_PATHS` (case-insensitive, `/` = `\`); unlisted path -> EACCES; shared mode never writes (EPERM). `-mmenc_keyfd` behaviour unchanged. Env instead of a protocol option because the concat demuxer opens its entries itself.
- `src/main/mmencShared.ts`: `sharedKeyEnv`, `runWithSharedKey`, `mmencSharedUsable` (functional probe: seals a file under a run key, reads it via the shared key, expects an unlisted path to fail).
- `docs/SECURITY.md` note. Notices unchanged (same protocol, same licence; build script already ships this file).
- `test/mmencShared.test.ts`: `node --import ./test/ts-hooks.mjs --test --test-force-exit test/mmencShared.test.ts` -> tests 3, pass 2, fail 0, skipped 1 (probe: binary not rebuilt). `npm run typecheck` clean.

## Not done
- The C patch is NOT compiled or run (no rebuilt binary; no shell compile available here). Expect possible first-build fixes.
- cp2 (sealed composites under a per-run key, sealed concat list, join to sealed output, 6 codec/container frame-equality test, unlisted-path refusal test, marker scan), cp3 (animated WebP), cp4 (full npm test + build + in-app export).
- Full `npm test` / `npm run build` not run (no wiring changed).

## Follow-up
Manager: rebuild FFmpeg, then re-run this task (CODEX-TASK stays `ready`; STATE has the next action). No queue file written: the same task continues.
