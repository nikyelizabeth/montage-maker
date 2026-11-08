# UX-home-combined-chip-colour

Agent: claude
Result: done
Lane: A (develop)

## What and why
Manager review (21:43 PT): on Home the "Combined" kind chip on recent project cards was pink, the same as Music. HomeV2 wants each studio's accent: Music pink, Combined purple, Video blue.

Cause: `KIND_COLOR.combined` in `HubView.tsx` was `var(--accent)`, which is pink under the Mirage accent.

Change: `KIND_COLOR.combined` now uses `var(--mirage-violet)` (#9B7BFF, brand violet, generated from `src/shared/designTokens.ts` into `ui/tokens.css`). It is a token, not a raw colour, and does not change with the accent setting, so Combined stays purple. Music (`--accent-2`) and Video (`--track-5`) are unchanged.

Image, Live and Document chips: no such studios exist in the app yet (see `planning/reports/fidelity/SIGNOFF.md`), so there are no chips to colour.

## Touched modules
- `src/renderer/src/components/HubView.tsx` (one line, the `KIND_COLOR` map). This is outside the task's `Owns:` (CSS only), because the chip colour is set inline from that map and no CSS-only route exists. Deviation recorded here.
- `planning/reports/fidelity/home.png` (recomposed), `planning/app/shots/fixtures/home-fidelity-mirage.png` (source shot).

## Checks (actual output)
- `npm run typecheck`: passed, no errors.
- `node --import ./test/ts-hooks.mjs --test test/designCheck.test.ts test/designTokens.test.ts test/appearance.test.ts`: `ℹ tests 25`, `ℹ pass 25`, `ℹ fail 0`, `ℹ skipped 0`. Includes "token coverage: no colour literal is left in styles.css" and "committed tokens.css equals the generated tokens".
- `npm run build`: built, no errors (two existing INEFFECTIVE_DYNAMIC_IMPORT warnings, unrelated).
- `powershell ... planning/hw.ps1 check planning/app/checks/ux-home-fidelity-shot.mjs`: all PASS (metrics 1440x900, 8 cards, 0 blank; mirage/light/hc shots; continue card has a real cover).
- `npm test` (full, once, before the last commit): `ℹ tests 2874`, `ℹ pass 2873`, `ℹ fail 0`, `ℹ skipped 1`. Same baseline as before this change.
- `npm run fidelity:compose -- planning/designs/concept/HomeV2.png planning/app/shots/fixtures/home-fidelity-mirage.png planning/reports/fidelity/home.png` → `wrote planning/reports/fidelity/home.png (2702x900)`.

Screenshot checked by eye: the Combined chips on Home 2, Home 5 and Home 8 are violet. The Music chips stay pink.

## Not done / follow-ups
- None for this task. Fidelity sign-off for Home is still the manager's (`SIGNOFF.md` is not edited here).

## Dirty tree note
The tree had many unrelated dirty paths from other sessions (planning/queue deletions, planning/app/shots, CODEX-TASK.md, SIGNOFF.md, OVERNIGHT). They were not committed.
