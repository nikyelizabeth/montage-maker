# FIX-raw-controls-allowlist
Agent: Claude
Result: done

Verified, no code change needed (already fixed by the Browser review fixes).
Command: `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/qaFixes162.test.ts`
Output: tests 12, pass 12, fail 0, skipped 0.
- "controls: the scan counts raw controls outside ui/ and the committed allowlist is not exceeded": pass
- "R5: the history setting says plainly when it is not encrypted": pass
Allowlist unchanged. No baselines or visible UI touched. Full `npm test`/build not rerun (no code change).
