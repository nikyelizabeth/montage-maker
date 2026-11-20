# R14-flags-audit

Agent: cursor  
Result: done  
Release: 1.6.16 · Lane A · Size small

## Journey status
No creator journey change. Audit only (MT-3 Combined/mastering flags + recovery). Music Video export still uses video audio only while `COMBINED_EXPORT_MIX` stays dark.

## What and why
Depends `R13-combined-mix` is done (CODEX-LOG 2026-11-18; commit `de34636af`). MT-3 requires every temporary Combined/mastering flag to have owner / purpose / retirement evidence, and recovery fallbacks must not be removed until criteria are met.

## Checkpoints
| # | Done when | Evidence |
|---|---|---|
| 1 Smallest missing slice | Goal met | Enriched `TRANSPORT_FOLLOW` + `COMBINED_EXPORT_MIX` rows with recovery/fallback text; added Combined/mastering audit section with **Removals planned: none** |
| 2 Verify help/tests | Quoted evidence | No new user-visible surface → no help/shots. `test/flagsCombinedAudit.test.ts` 4/4; with `combinedMix` 13/13; typecheck clean; full `npm test` 6109/6099/0 fail/10 skip; `npm run build` ok |

## Audit verdict
| Item | Verdict |
|---|---|
| `TRANSPORT_FOLLOW` | Registered; on; retirement **not met** (real-device lip-sync + Quick view). Keep off fallback. |
| `COMBINED_EXPORT_MIX` | Registered; **dark**; enable **not met** (`R13-combined-mix-wire` + parity). Keep video-only / warn recovery. |
| Mastering panel / scopes / loudness / CD | Product surfaces, not temporary compile-time flags. |
| `labs.pictureModulation` | Labs register only; not FLAGS.md architecture. |
| Permanent Combined recovery rows | Keep (`Browser/video…`, `Device-loss/null clock`). |

**Removals planned: none.**

## Touched modules
- `docs/FLAGS.md` (register + audit section)
- `test/flagsCombinedAudit.test.ts` (new)

## Tests (real output)
- `npm run typecheck` → clean (`tsc --noEmit`, no output)
- `node --import ./test/ts-hooks.mjs --test test/flagsCombinedAudit.test.ts test/combinedMix.test.ts` → `tests 13 / pass 13 / fail 0`
- `npm test` → `tests 6109 / pass 6099 / fail 0 / skipped 10`
- `npm run build` → ok (main/preload/renderer)
- `npm run docs:map:check` → (recorded in commit turn)

## Decisions
- No FLAGS row invented for mastering UI (already shipped commands/help).
- No help page: feature stays dark; honesty already “video audio only” until wire.
- No follow-up queue file: nothing left in scope; enable/retire stays on existing `R13-combined-mix-wire` + FLAGS retirement criteria.

## Entry dirty (not committed)
Shared planning/app shot and queue noise present on entry; listed, not staged.

## Manager: delete
none
