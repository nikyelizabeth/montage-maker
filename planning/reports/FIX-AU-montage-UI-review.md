# FIX-AU-montage-UI-review

Agent: claude
Release: 1.8.5 · Lane A
Result: done

## What changed
- **M1** `src/shared/commandOrganisation.ts`: removed the false `studio-bar` / "Music Video assists bar" / `via: 'direct'` surface for `combined.autoMontage`. Real access points are Tools menu + Ctrl K only. `test/fixtures/ui-feature-inventory.json` regenerated with `npm run ui:inventory` (15-line diff, only that command).
- **M2** `src/shared/montage/autoMontage.ts`: new pure op `restore` (removes the id from `exclude`; keep list and seed untouched). `AutoMontageHost.tsx`: "Left out (n)" list with a Restore button per clip; Restore re-plans through the same `change()` path, so Keep/Shuffle state survives. Each action is one state step.
- **L1** `plan.notes` (short material / reused shots) now shown under the EDL.
- **L2** skipped (not trivial: the note div is not a drop-in for the shared Notice/Toast).
- Test: `test/autoMontage.test.ts` "restore undoes Leave out without touching keep or seed".

## Checks (real output)
- `npm run typecheck`: clean.
- `autoMontage.test.ts qaUi.test.ts shortcutSnapshot.test.ts`: 23 pass, 0 fail.
- `automation*.test.ts uiSecurity*.test.ts`: 99 pass, 0 fail.
- Harness paused (planning/NO-APP-HARNESS): no app screenshots. L4 still owed.

## Not done
- L2 (shared Notice), L3 (analysis feed), L4 (shots).
- Re-review is queued by the manager: planning/queue-hold/2200b20b-UIREVIEW-AU-montage-UI-fix.md.

## Manager: delete
none
