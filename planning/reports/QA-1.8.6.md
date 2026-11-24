# QA-1.8.6 (Live Studio pro activation pack)
Agent: Claude
Result: done (no critical/high open)

## Evidence
| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | clean (before and after the fix below) |
| Full tests | `npm test` | `tests 7746 / pass 7734 / fail 0 / cancelled 0 / skipped 12` |
| Build | `npm run build` | electron-vite main, preload and renderer built, no errors |
| Health | `npm run health:check` (first run) | FAIL: one NEW dependency cycle (35 files in src/shared incl. assistant/routing.ts) |
| Health | `npm run health:check` (after fix) | `10 cycles (baseline 11), 2 boundary violations (baseline 2), 48 high-complexity (baseline 50), duplication 0.9%`; `Health check OK` |
| Routing + UI gate after fix | aiRouting + qaUi tests | 20 pass, 0 fail |
| Native build/test | not run | no native audio code touched in the 1.8.6 range (REVIEW-1.8.6) |
| Live harness / app screenshots | not run | harness paused (planning/NO-APP-HARNESS) |
| Real streaming / Stream Deck / lights / guests media | untested | not OWNER-PRESENT today |

## Finding fixed in this QA (medium, not Live)
The AI-routing work (commit e60e8e39b, not part of 1.8.6) made `src/shared/ai.ts` import `assistant/routing.ts`, which had a type import of `providers.ts`; `providers.ts` -> `cloud.ts` -> `ai.ts` closed a new cycle and failed health:check.
Fix: `routing.ts` now declares a small structural `RoutingRegistry` (get, requireCapability) instead of importing `CloudProviderRegistry`; behaviour unchanged (the real registry satisfies it, typecheck clean, routing tests pass).

## Live acceptance (from code review, REVIEW-1.8.6, plus the green suite)
- Go Live rules and key sealing: unchanged (no diff to liveCredentials/liveNetworkSink); guests/captions never touch stream keys.
- Opt-in: captions refuse without opt-in/model/unlocked/unprotected; guests need an explicit start.
- Replay: CaptureRing only (single `new CaptureRing(` in captureController.ts), no second engine.
- Dark flag: all new `live:*` handlers gate on `liveStudio`; exposed-commands.json unchanged.
- J2/J7 honesty: CaptionService is not yet fed live audio (REVIEW finding 3, LOW). The help text says captions need an audio feed; I did not re-read the UI in the app (harness paused), so J2 caption stages stay "not claimed". Guest media plane is `unavailable` by design.

## Deferred / open (all low)
1. userInitiated is renderer-supplied (guest channels), acceptable, revisit with a real media plane.
2. `isProtectedSource: () => false` placeholder in index.ts, wire before protected sources can be Live scene sources.
3. CaptionService has no live audio feed yet.
4. Version: package.json is 1.8.8; PREP must reconcile with the manager before R-release-1.8.6.
5. docs/HEALTH.md had an uncommitted change before this session; left untouched.

Critical/high open: none.
