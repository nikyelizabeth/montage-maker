# UX-component-library-and-tokens-d (1.6.8)
Agent: Claude
Result: partial (cp1, cp2, cp4 done; cp3 done for Inspector, LowerPanel and BrowserView left with reasons; follow-up 3434e)

## What / why
Finished most of the migration from 3434c cp2 with no behaviour change.

- cp1 (002bb646): LibraryView (empty removed, import, remove, find duplicates, name prompt), LibraryTransfer (5), RenderDialog (4 phases), ProtectionDialogs (6), ProjectProtection (6) now use `Dialog`. Forms keep their `<form id>` and the submit buttons use `form=`. `dismissible={!busy}` where the old dialog ignored Escape while busy; `dismissible={false}` for RenderDialog phases and the recovery-key display (old ones had no Escape). Only wrapper markup changed in the encryption/protected dialogs; no password, key or media logic was touched. `Dialog` change: it no longer overrides a child's `autoFocus` (Cancel in destructive confirmations used to lose focus to the first button, i.e. the destructive one) and the opener is captured at first render so focus returns correctly.
- cp2 (d5ad1e3d): Switch gained `title` and `testId`. Preferences (5), Updates (2), Online assistant (1), Storage (3) on Switch. `ui:audit` now counts `<Switch` as role=switch (the library Switch renders it); gallery demos excluded.
- cp3 (81e697b5): Inspector category strip on `Tabs` (compact CSS; `accessibility.test.ts` source check updated to assert library Tabs).
- cp4: full test, build, gallery harness, MAP, README migration paragraph.

## Audit (npm run ui:audit)
role=dialog 60 -> 43 (target <= 45); role=switch 1 -> 12 (target >= 10, with the counting change above); role=tab 4 -> 3 literal strips; buttonClassVariants 135 (unchanged).

## Tests (actual output)
- typecheck: clean.
- `npm test`: first full run 2607 tests, 2606 pass, 1 fail (`accessibility.test.ts` "Inspector tabs have tab roles": source grep for role="tab" in InspectorShell). Fixed to check the library Tabs; `accessibility.test.ts` then 9/9 pass. Other 2606 passed in that run (not re-run after the one-test fix).
- `uiLibrary.test.ts` 12/12 (Switch title/testId assertion added).
- `npm run build`: ok.
- Harness: `hw.ps1 check planning/app/checks/ui-gallery.mjs` pass: no text-clip in 4 configs + 200%, Fader/Knob keys, dialog opens with focus inside, Escape closes (exercises the changed Dialog focus code). I recreated `planning/app/checks/ui-gallery.mjs` from HEAD because it was missing in the working tree (shown as deleted at task start). Screenshots: planning/app/shots/ui-gallery-*.png.
- Not run: in-app screenshots of the migrated Library/Protection/Preferences dialogs (needs a profile with a Library; `.field` layout around Switch in Preferences is unchecked visually).

## Left and why (cp3, cp2 remainder) -> follow-up 3434e
- LibraryPickerDialog: wraps the whole Library, has no title.
- `.mu-toggle` mute/solo/arm/invert/pre-post: need a per-kind selected colour plus the check cue in `Button selected` first (colour-blind cue and forced-colors outline exist today).
- LowerPanel tabs: `Tabs` needs per-tab testId, `aria-controls`, "none selected while collapsed", and the collapse button is inside the tablist (invalid ARIA; fix on migration).
- BrowserView tabs: per-tab close button needs a trailing-action slot in `Tabs`.
- Notification table checkboxes (4 per row): need a visually-hidden label variant of Switch.
- Remaining `.modal-backdrop` dialogs (~35 files).

## Decisions
Auto-focus fix in Dialog is a behaviour fix needed for safe migration. Audit counting change is a measurement change, noted above.
