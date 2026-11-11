## STATE (updated 2026-11-10T23:10 by claude-opus)
Last commit: (this commit) FIX-UX-home-card-menu-password-final
Done: 1, 2, 3, 4, 5
Next action: none (task done); leftovers in planning/queue-hold/3481a10b1b1a1-UX-home-card-menu-polish-v5.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see CODEX-LOG line (commit "FIX-UX-home-card-menu-password-final ... (claude-opus)")
Model: opus
Agents: claude-opus
Id: FIX-UX-home-card-menu-password-final
Release: next
Lane: A
Size: small
Depends: UIREVIEW-UX-home-card-menu-password-and-rename
Owns: src/renderer/src/components/ProjectProtection.tsx, planning/app/checks/ux-home-card-menu-password.mjs, planning/app/shots/home-card-menu/, planning/reports/FIX-UX-home-card-menu-password-final.md, test/ (one small test only if cheap)
Must-not-touch: native/, project encryption/keyring logic (only the field hint UI changes), planning/reports/fidelity/SIGNOFF.md, any qa:ui baseline

# Goal
Final fix round from planning/reports/UIREVIEW-UX-home-card-menu-password-and-rename.md (findings 5, 6, 7). Review-loop cap: NO further UIREVIEW after this; anything left goes to planning/queue-hold (visual polish v5) and the report's "Not done".

## Platform fit
Reuses: the shared dialog/field hint pattern (docs/design-system/) already used by other password dialogs. Registers: nothing new. Specialised: none. New shared pattern: no.

## Checkpoints
1. Password hint no longer covers the confirm field. `ProjectProtection.tsx:242` uses a native `title` ("At least N characters. Opens this project only") that draws over "The same password again". Replace it with the shared field-hint pattern (short hint under/beside the field or aria-describedby + the dialog's existing text), without a hover tip over another control. Done when: the dialog shot with the Password field focused/hovered shows both inputs fully visible, and typecheck passes.
2. Check correctness. In `ux-home-card-menu-password.mjs`, dismiss the recovery-key dialog by its exact "I've saved it" button inside the dialog, then assert no dialog/backdrop remains before opening the protected menu. Open the "â‹¯" menu with a real pointer click (CDP Input.dispatchMouseEvent), not a script `.click()`. Done when: `home-card-menu-protected.png` shows Home with only the menu (no recovery dialog) and the check passes.
3. Popup stacking over modals (low). With the recovery-key dialog open, try a real pointer click on the card "â‹¯" and keyboard Tab focus. If either opens the menu above the modal, block it (the modal must own the input). Record the result in the report either way.
4. Evidence: shoot unprotected menu, Add password dialog and protected menu in Mirage, Light and High contrast at 1440x900, plus Mirage at 1366x768. Read every shot yourself and list differences in the report.
5. Typecheck + `node --import ./test/ts-hooks.mjs --test test/homeCardMenu.test.ts test/hubRecentActions.test.ts`; full `npm test` before the commit if any CSS/token changed (manager rule 2026-11-10 00:50). Commit, report, CODEX-LOG line.

## Manager decisions (made by reviewer, apply them)
- Keep the dialog's long security explanation paragraphs (they are disclosures about what gets encrypted); do not move them in this task.
- The badge overlap on the Home card ("1 gap in coverage" over a blue pill) is out of scope: note it for queue-hold, do not fix here.
- In-app checks copy the shared fixture first (already done by lib/fresh.mjs makeProject); never protect the shared fixture.
