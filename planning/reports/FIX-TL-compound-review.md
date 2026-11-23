# FIX-TL-compound-review

Agent: claude
Lane: A
Result: partial (H1 and M1 fixed with evidence; M2 decoy/protected evidence not produced)

## What / why
H1 of UIREVIEW-TL-compound: Group / Ungroup / Open / Parent refusals were computed and then discarded (`void groupSelected()` etc.).

- `src/renderer/src/store/compoundNav.ts`: new `sayRefusal()` pushes the refusal through the app's existing `pushToastNotification` (same pattern as TrimMode). Every registered command (menu, context menu and Ctrl K all run the registry handler) now goes through it. `run()` now appends the op's real reason (`r.error`), e.g. depth / locked lane / owner lock, instead of a bare "not done." Added in-app check hook `window.__mmCompound` (same pattern as `__mmSel`).
- `src/renderer/src/components/SequenceTabs.tsx`: the Parent crumb button toasts its refusal too.
- Modules touched: compound editor store + sequence tab strip only. No project-format, op, or security change.

## Evidence (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/compound.test.ts test/compoundParity.test.ts`: 10 tests, 10 pass, 0 fail.
- `npm run build` then `planning/hw.ps1 check planning/app/checks/tl-compound-ui.mjs`: `tl-compound-ui ok`, all PASS, including new:
  - `refusal-group-visible`, `refusal-ungroup-visible`, `refusal-open-visible`, `refusal-parent-visible` (toasts "Select two or more clips next to each other in one lane to group them.", "Select one compound clip to ungroup it.", ...)
  - `refusal-locked-lane-visible`: toast `Group into compound clip: not done. compound.group: Panel 1 is locked. Unlock it first.`
  - `crumb-visible-light`, `crumb-visible-hc`
- Shots (Read by me): `planning/app/shots/tl-compound-open-light-1280x800.png`, `tl-compound-open-hc-1280x800.png` (Parent crumb "◂ Parent  Sequence 1 › Compound 2" readable in both), `tl-compound-refusal-1280x800.png` (bell badge shows the new notices; the toast channel is the notification centre, as elsewhere in the app).

## Not done (honest)
- M2(c) protected/decoy proof (decoy cannot reach real compound chrome): no harness assert or shot. Compound ops stay in the normal ops path, unchanged here. Owner-lock refusal and nest-depth refusal share the same toast path but were not separately driven (depth covered by `test/compound.test.ts`; locked lane driven in harness).
- Undo-of-Group shot optional, not taken.
- Only 1280x800, Mirage/Light/HC; no UIREVIEW re-review queued by me (manager places `1800b21b-UIREVIEW-TL-compound`).

## Deviations
None. Light shot reads as a mixed theme (page chrome light with pink Mirage accents) because the harness only flips `data-skin`/`data-theme` like arch-b2-song-bar.
