# CA-take-stacks report
Agent: Claude
Result: partial

## What
- New pure module `src/shared/montage/takeStacks.ts` built on the existing clip-alternates ring (`alternates.ts`): `recognizeTakeGroups` (name stem + similar length, skips protected/missing, capped at 5000 items), `stackView`, `stackGroup`, `swapTake`, `splitTake`, `confirmStack`, `stackRefusal` (protected + 12-alternate limit).
- No project-format change (stacks are `alts`, which already stamps `requires: alternates`); no media is deleted by any op; music take lanes (`comping.ts`, MV takes) untouched.
- Audit: music/MV takes use the same `alternates.ts` ring (`cmWave2Takes.ts`), so the new ops work for both; video had only Inspector add/pick-final/Alt+] cycle, no group view/split/recognition.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/takeStacks.test.ts test/clipAlternates.test.ts`: tests 11, pass 11, fail 0.
- `npm run typecheck`: clean.
- Not run: full npm test/build, qaUi/shortcut/automation checks (no UI or commands added), harness.

## Not done (follow-up `planning/queue/2000a13b-CA-take-stacks-ui.md`)
- Store ops, Inspector UI, takeStack.* commands, harness + screenshots, UIREVIEW. Audio-fingerprint/transcript/framing recognition deferred to 1.8.3b.
- Ledger gap SP-1/PW-9 is therefore partial: logic closed, UI open.

## Decisions
- Recognition is a suggestion only; the user confirms. Safest option: heuristic by name+length, no network/model.
