# PREP-1.7.0 (release notes for the Live Studio core cut)

Agent: claude
Result: done

## What
- Added "Release 1.7.0: Live Studio core (first slice, off by default)" to `docs/help/whats-new.md`; regenerated `src/shared/offlineHelpPages.generated.ts` (`npm run help:offline:gen`, 188 pages).
- Version bump files left alone: release-auto does the bump (package.json is still 1.6.24).

## Gate confirmation
- QA-1.7.0b: Result done, nothing critical/high (typecheck, 6788 tests / 0 fail, build, health:check, docs:map:check, audit:release, bench:budgets, journeys). REVIEW-1.7.0: PASS, 0 critical/high.
- Evidence this session: `npm run typecheck` clean; `node --import ./test/ts-hooks.mjs --test test/help.test.ts test/offlineHelp.test.ts test/whatsNewI18n.test.ts` -> tests 11, pass 11, fail 0. Full `npm test` and `npm run build` were not re-run: this change is docs plus a regenerated help file only; QA-1.7.0b ran them on fb22abe72.
- Static installer/package inspection: not performed beyond the above. No install/uninstall performed.

## Acceptance
- Notes truthful: say Live Studio is OFF in this release (the flag cannot turn on in a packaged app). No broadcasting/RTMP claim, only "not in this release". Virtual camera described as test sink, `unavailable` on all OS; signed driver not claimed.
- Deferred stated: broadcast (1.7.1, also off), signed vcam driver, segmentation models, real-device checks.
- No GPL/libobs (REVIEW-1.7.0 grep). YuNet MIT recorded in docs/DEPENDENCIES.md line 62; virtual cam section at line 66 records no dependency added.

## For the manager (decision, not changed)
- REVIEW note 1: Go Live/RTMP code ships physically in the 1.7.0 bundle though unreachable. A build-time exclusion would be needed if the owner wants none of it in the cut.
- Working tree had many unrelated uncommitted changes on entry (planning shots, queue files, HEALTH.md etc.); not touched or committed by this task.

## Follow-ups
None.
