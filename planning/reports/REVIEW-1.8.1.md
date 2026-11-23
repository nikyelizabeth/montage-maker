# REVIEW-1.8.1 (Advanced timeline part 2 + multicam first slice)
Agent: Claude
Result: done (no critical/high; 2 medium filed below, 1 FIX name reserved)

## Scope read
Source: `src/shared/oplayer/{multicam,multicamSwitch,multicamExpand,multicamSync,compound}.ts`, `src/shared/montage/migrate.ts` (multicam clean + requires), `src/shared/automation/commandMeta.ts` (holds), `audio.ts` audioFrom path. Commit list since prior release reviewed via `git log --stat` (MC-*, TL-compound*, FIX-*). UI files (SequenceTabs, MulticamBar, compoundNav, multicamNav) were checked through their commit stats and the UIREVIEW/FIX tasks in Depends, not re-read line by line.

## Evidence
- `npm run typecheck`: clean (tsc --noEmit, no output).
- multicamModel, multicam-switch, multicam-expand, multicam-audio, multicam-sync, multicamParity, multicamGap, multicam-ops, compoundParity: 42 tests, pass 42, fail 0 (includes the real-FFmpeg frame parity at 25 and 29.97 fps and the compound parity frame).

## Acceptance
- Additive project fields only: `multicam`, `multicamRef`, `audioFrom` are optional; `multicam` is cleaned on load (junk dropped, unknown fields kept, no rewrite of switch sources) and stamps `requires` `multicam` (MULTICAM_FEATURE in migrate.ts). No destructive migration. PASS.
- `docs/automation/exposed-commands.json`: no multicam/compound/sequence entries; `commandMeta.ts` holds the multicam/compound commands. PASS.
- MV takes not replaced; CC-8 / picture-lock not claimed anywhere reviewed. PASS.
- No new network calls, deps or GPL/OBS code in the reviewed files (pure in-tree TS; sync reuses `ingest/sync`). PASS.
- RT audio: multicam code is pure and runs off the audio thread; audio events only read derived `audioFrom`. No native/RT files touched. PASS.
- Protected media / decoy: no plaintext writes in these modules (pure data). Decoy deny for card offload was fixed in db5a1f1ec with a test. I did not run decoy/protected tests for multicam itself: not verified here.
- Not run: full `npm test`, build, harness (review only).

## Findings
| # | Sev | Where | Issue |
|---|-----|-------|-------|
| M1 | medium | `compound.ts:135` `flattenCompounds` -> `expandMulticam(flat, { fps })` | `available`/`online` are never passed, so every angle resolves to state `ready` in preview and export. The switch bar (FIX-MC-switch-review) shows offline/missing angles and refuses cuts to them, but an angle that goes offline after a cut was made is still expanded to its source: preview/export hit missing media instead of the documented black/silence gap. Fix: pass the library's available/online sets into flattenCompounds (or expand at a layer that has them). |
| M2 | medium | `multicamSwitch.ts:174` (`in: Math.max(0, from)`) | A negative offset (angle started later, as the MC-sync timecode test produces) with a span starting before that angle exists clamps `in` to 0 without delaying `start`, so that angle's picture plays early (out of sync) for the span. Fix: when `from < 0`, shorten/delay the span by `-from` and leave the gap black. Add a test with a negative offset. |
| L1 | low | `multicamExpand.ts:50` | Clones the host with `JSON.parse(JSON.stringify(c))` per span; fine at current sizes, structuredClone/targeted copy later if large switch lists are slow. |

Critical/high: none. Medium capped per review-loop rule: M1 and M2 go into ONE fix round, name reserved `FIX-REVIEW-1.8.1-ml` (manager places the file; I did not create a queue file).

## Still deferred (90-DEFERRED, confirmed out)
CC-8 / picture lock, any second timeline engine, multicam UI beyond the switch bar (angle viewer grid / live record), take replacement in Music Video, nested-compound retime of reverse/boomerang cuts (windowChild refuses non-plain trims).

## Follow-ups
- FIX-REVIEW-1.8.1-ml: M1 + M2 above, with tests.
- QA-1.8.1 should run the full suite, build and the compound/multicam harnesses.
