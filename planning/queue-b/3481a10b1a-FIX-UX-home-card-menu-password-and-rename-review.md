# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UX-home-card-menu-password-and-rename-review
Release: next private build
Lane: B
Size: small
Depends: UIREVIEW-UX-home-card-menu-password-and-rename
Owns: src/renderer/src/components/homeCardMenu.ts, src/renderer/src/components/HubRecentCard.tsx, src/renderer/src/components/HubView.tsx, src/renderer/src/App.tsx, src/renderer/src/styles.css, test/homeCardMenu.test.ts, test/hubRecentActions.test.ts, planning/app/checks/ux-home-card-menu-password.mjs, docs/MAP.md, planning/reports/FIX-UX-home-card-menu-password-and-rename-review.md
Must-not-touch: native/, baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the two medium differences in planning/reports/UIREVIEW-UX-home-card-menu-password-and-rename.md:
1. The hover tooltip on a Home card menu item (e.g. "Rename the project file (Enter saves, Esc cancels)") covers the rows below it, hiding Add password… / Change password…. Remove the tooltip from menu rows (the label is self-explanatory), or place it so it never overlaps menu items. The menu must show every item readable while any row is hovered or focused.
2. After a menu item launches a dialog (Add/Change/Remove password…, Rename…), close the Home card menu, so it is never drawn over the modal backdrop.

## Checkpoints
1. Fix 1; done when the harness shot with Rename hovered shows all menu rows unobstructed (protected and unprotected).
2. Fix 2; done when, after clicking Add password…, no menu is visible behind or above the dialog. A small unit test covers the close-on-action logic if cheap.
3. Re-run `node --import ./test/ts-hooks.mjs --test test/homeCardMenu.test.ts test/hubRecentActions.test.ts`, typecheck, the check `ux-home-card-menu-password.mjs`, and recapture both shots; Read both images and list differences.
4. Run the full `npm test` before the last commit (CSS change rule). Queue a new review `planning/queue-b/3481a10b1b-UIREVIEW-UX-home-card-menu-password-and-rename.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md; Depends: this fix). Per the review-loop cap this is the last round; anything further goes to queue-hold.

## Manager decisions
- Password actions stay on the existing ProjectProtection dialogs; Lock now via project.lock; rename via project.rename (unchanged).
- Rename stays the first menu row (primary tier).
