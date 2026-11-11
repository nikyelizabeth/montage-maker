# FIX-UX-home-card-menu-password-final

Agent: claude-opus
Result: done
Journey status: Home → project card ⋯ → Add password → recovery key → protected card menu: complete without workaround in Mirage, Light, High contrast (1440x900) and Mirage 1366x768 (no regression of the passing Home/protect stages).

## What / why (findings 5, 6, 7 of UIREVIEW-UX-home-card-menu-password-and-rename)
1. **Password hint covered the confirm field (finding 5).** `ProtectProjectDialog` put "At least N characters. Opens this project only" in a native `title` on the Password input, which Windows draws over "The same password again". Replaced with the shared field-hint pattern (`ui/Fields` TextField: `.ui-textfield` column + `.ui-hint` note + `aria-describedby`): the hint now sits under the Password input. The redundant `title` on the confirm input was removed too (its label says the same; a tip there would cover the recovery-key checkbox). No CSS/token change; encryption/keyring logic untouched. Touched module: ui (`src/renderer/src/components/ProjectProtection.tsx`).
2. **Check correctness (finding 6).** `planning/app/checks/ux-home-card-menu-password.mjs` rewritten: the ⋯ menu, menu rows, Cancel, Protect project and "I've saved it" are pressed with real CDP `Input.dispatchMouseEvent` (hover the card first, then press/release at the button centre); the recovery-key dialog is dismissed by the exact "I've saved it" button inside `[role="dialog"]`; the check asserts no `.ui-scrim`/dialog remains before opening the protected menu, and again with the protected menu open.
3. **Popup stacking over modals (finding 7, low).** With the recovery-key dialog open: real pointer click at the card ⋯ position → no menu (`{"menu":[],"dialog":2}` = scrim + dialog); 8 real Tab presses cycle Copy → Save to file… → I've saved it inside the dialog only, no card menu. **Result: the modal already owns the input; no code change needed.**
4. Evidence shots (below), each read by me.

## Commits
- see CODEX-LOG line / STATE (single commit for this task).

## Tests (real output)
- `npm run typecheck` → `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/homeCardMenu.test.ts test/hubRecentActions.test.ts` → `tests 13 / pass 13 / fail 0`.
- New `test/protectPasswordHint.test.ts` (source guard: password inputs have no `title`, hint is an aria-described `ui-hint`) → `tests 1 / pass 1 / fail 0`.
- Full `npm test` not run: no CSS/token change (manager rule 2026-11-10 00:50 applies only to CSS/token changes).
- `npm run build` OK; `npm run docs:map:check` was stale (HEAD already stale: test/foundations count) → `npm run docs:map` regenerated, committed.
- In-app: `hw.ps1 check planning/app/checks/ux-home-card-menu-password.mjs` → **65/65 passed** (incl. `password hint under the field, confirm field fully visible {"titles":[null,null],"describedBy":true,"hintAboveConfirm":true,"bothVisible":true,"confirmOnTop":true,"focused":true}` in every theme/size, `no dialog or backdrop left after the recovery key 0`).

## Screenshots (planning/app/shots/home-card-menu/)
| Shot | Mirage 1440 | Light 1440 | HC 1440 | Mirage 1366 |
|---|---|---|---|---|
| Unprotected menu | home-card-menu-unprotected.png | -unprotected-light-1440.png | -unprotected-hc-1440.png | -unprotected-mirage-1366.png |
| Add password dialog (Password focused + hovered) | home-card-menu-add-password-dialog.png | -add-password-dialog-light-1440.png | -add-password-dialog-hc-1440.png | -add-password-dialog-mirage-1366.png |
| Protected menu | home-card-menu-protected.png | -protected-light-1440.png | -protected-hc-1440.png | -protected-mirage-1366.png |

## Differences seen when reading the shots
| Element | Expected | App | Status |
|---|---|---|---|
| Password hint | under field, nothing over confirm field | "At least 8 characters. Opens this project only." under the input; confirm field fully visible, all themes | fixed |
| Protected menu shot | Home + menu only | Home + menu, no recovery dialog/backdrop, all themes | fixed |
| Light/HC theme shots | present | present, text readable, focus ring visible on Password | fixed |
| Card ⋯ menu placement | anchored to the ⋯ button | at 1440x900 the menu opens at the card's left edge (x≈4) and covers the card name and part of the "Protected" pill; at 1366x768 it flips up over the Create row | low, not fixed → queue-hold |
| Card badges | no overlap | "1 gap in coverage" badge sits over the blue kind pill | out of scope (manager decision) → queue-hold |
| Dialog disclosure paragraphs | kept | kept | kept (manager decision) |

## Not done (moved to queue-hold, review-loop cap)
- planning/queue-hold/3481a10b1b1a1-UX-home-card-menu-polish-v5.md: menu anchoring near the card's left edge; badge overlap on the Home card.

## Deviations
- Theme shots set the `<html>` data-theme/skin/contrast attributes directly (as ux-home-fidelity-shot.mjs does) rather than going through Preferences.
- Manager: delete — none.
