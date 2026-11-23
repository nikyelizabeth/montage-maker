# FIX-MIX-v3-sections-eq-gate-review

Agent: claude-opus
Result: done

Journey status: Music Mix view. No passing stage changed. The Master EQ BYP button now works; the Master GATE tooltip is truthful.

## What and why
- **M1 (medium) Master BYP did nothing.** `StripEqSection` ran `if (cmd) onWhy?.(musicCommand(cmd))`. Optional call
  skips evaluating its arguments, so with no `onWhy` (MasterStrip passes none) `musicCommand` never ran. Fix in
  `src/renderer/src/components/music/stripSections.tsx`: run `const why = musicCommand(cmd)` first, then `onWhy?.(why)`.
  MasterStrip has no why/notice handler of its own, so none is passed (Codex decision: no new notice line on the master
  strip; a refusal stays silent like the master fader). Track strips behave exactly as before.
- **L4 (low) Master GATE tooltip.** `MasterExtraMeters` always reported `has: false`, so the title said "No gate insert on
  this strip" even with a master gate. It now takes `hasGate` (Mixer.tsx MasterStrip: `gatePosition(inserts) >= 0`) and the
  title then reads "Master gate: no live reading from the engine yet". The value stays "—"; no reading is invented
  (`GateReading.noLiveTitle`, optional, used only by Master).

Touched modules: renderer music mixer (`stripSections.tsx`, `stripExtraMetersView.tsx`, `Mixer.tsx` MasterStrip only), test
`test/mixerV3Sections.test.tsx`. No command, shortcut, model or engine change.

## Tests (real output)
- `npm run typecheck`: `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/mixerV3Sections.test.tsx test/mixerStripSections.test.ts`:
  `tests 16, pass 16, fail 0` (new: "FIX M1: Master BYP bypasses the master EQ insert in one undo step; a second click
  turns it back on", which also asserts the L4 title: not /No gate insert/, matches /no live reading/, value "—").
- AGENT-PROMPT rule 8 gate set (`test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts
  test/uiSecurity*.test.ts`): `tests 113, pass 113, fail 0`.
- Full `npm test` / build not run: small fix task, Tests line names the targeted files only.

## In-app checks
Harness paused (planning/NO-APP-HARNESS). Behaviour shown by the DOM test above.

## Follow-ups
- Re-review written: `planning/queue-hold/2160a02b-UIREVIEW-MIX-v3-sections-eq-gate-fix.md` (M1 + L4 only, last round).

## Deviations
None. L1, L2, L3, L5 left as the reviewer decided.
