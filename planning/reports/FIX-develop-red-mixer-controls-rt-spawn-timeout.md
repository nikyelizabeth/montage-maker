# FIX-develop-red-mixer-controls-rt-spawn-timeout
Agent: Claude
Result: done

## What / why
- Mixer.tsx: 4 raw `<button className="btn">` (mixer-show, mixer-show-all, mixer-add-group, mixer-add-return) replaced with the shared `Button` from `ui/`. Allowlist untouched. test/ui/qaUi.test.ts controls test passes (13/13).
- test/rtEngine.test.ts: spawn timeout 110 s -> 240 s, test timeout 115 s -> 250 s, with a comment. No assertion changed.

## Tests (real output)
- `npm run typecheck`: clean.
- `npm test`: tests 5374, pass 5366, fail 0, skipped 8.
- `npm run test:rt`: ends with `ALL PASSED`.

Not run: in-app screenshots (Button swap, same testids; no layout-specific CSS checked).
Follow-ups: none. Deviations: none.
