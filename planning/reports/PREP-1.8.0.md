# PREP-1.8.0
Agent: Claude
Result: done

## What
Version bump 1.7.3 -> 1.8.0 in `package.json` and `package-lock.json` (both the root `version` and `packages[""].version`). Static checks only; no live install/uninstall, no publishing.

## Dependencies met
- QA-1.8.0: partial only because `health:check` failed (no critical/high functional defect). FIX-QA-1.8.0-health: Result done, `health:check` OK, full `npm test` 7020 tests / pass 7008 / fail 0.
- FIX-TL-freeze-reverse-review: Result done, full `npm test` 7020 / 7008 / 0 (green after the freeze/badge fix, so no re-run needed here).
- UIREVIEW-TL-freeze-reverse-fix: Result done, PASS (0 high / 0 medium).

## Static checklist
- package.json / package-lock.json version = 1.8.0 (git diff: 2 files, 3 insertions, 3 deletions, version lines only).
- Dependencies: `git log -- package-lock.json` shows the lockfile changed only at PREP bumps (last 6df284307 = 1.7.3); `git diff 6df284307 HEAD -- package.json` is empty. No dependency added or changed since 1.7.3, so no new licence entries are needed in DEPENDENCIES.md / CODEC-LICENSING.md / notices, and no GPL dependency slipped in.
- No FFmpeg/codec change in this prep.
- Nothing added to docs/automation/exposed-commands.json; stable checkout and data untouched.

## Not run
Full `npm test`/build were not re-run in this task (static-only prep). The runner's release script runs the full suite, typecheck, build and smoke start.

Follow-ups: TL-compound-c (queued separately). Ready for runner R-release-1.8.0.
