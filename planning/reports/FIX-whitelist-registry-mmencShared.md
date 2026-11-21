# FIX-whitelist-registry-mmencShared

Agent: Claude
Result: done
Lane: A (montage-maker-dev, develop)

## What / why
R-release-1.6.23 stopped because `test/ffmpegProtocolWhitelist.test.ts` ("every direct FFmpeg spawn site has a recorded whitelist decision") failed: `src/main/mmencShared.ts` contains a direct `spawn(bin, ...)` in `runWithSharedKey` but had no entry in the `SITES` registry.

Verified before editing: `runWithSharedKey` has exactly two callers, both in `mmencShared.ts` itself (the capability probe, lines 83-84), and both pass `-protocol_whitelist mmenc,file`. No product code was changed.

## Change
- `test/ffmpegProtocolWhitelist.test.ts`: added the `src/main/mmencShared.ts` entry to `SITES` (placed before `mmencOutput.ts`) with the decision text given in the task.

## Commits
- see commit below (test + this report only)

## Tests
Targeted:
```
node --import ./test/ts-hooks.mjs --test test/ffmpegProtocolWhitelist.test.ts
ℹ tests 5
ℹ pass 5
ℹ fail 0
```
Typecheck: `npm run typecheck` (tsc --noEmit) produced no errors.

Full suite (run once, before the commit):
```
npm test
ℹ tests 6726
ℹ pass 6714
ℹ fail 0
ℹ cancelled 0
ℹ skipped 12
```

## Deviations / follow-ups
- Not updated: `planning/CODEX-TASK.md` Status line and `planning/CODEX-LOG.md` line. Both files already had unrelated uncommitted changes from other work in this worktree, and the rules say not to commit dirty paths. The task Status and log line need to be recorded by whoever owns those files: Status `done`, log `FIX-whitelist-registry-mmencShared | Claude | Result: done`.
- No `Output:` sha is recorded in the task file for the same reason.
