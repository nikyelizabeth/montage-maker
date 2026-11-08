# UX-accessibility-errors-empty-states-b
Agent: Claude
Result: done

## Journey status
No journey stage regressed. Home, unlock (PIN and password), name prompt and dialogs are now covered by a keyboard-walk test; unlock errors are announced to screen readers.

## What changed
- cp1+cp2 (3064aa0e): `test/a11yKeyboard.test.tsx` (jsdom + axe-core, dev dependencies). Covers Home, NamePrompt, LockScreen (PIN and password), ProfileDialog and the shared Dialog: initial focus, Tab/Shift+Tab walk and wrap, Esc closes, focus returns to the opener, global `:focus-visible` rule. axe: 0 serious/critical on all of them. Fixes found by axe: Password box had only a placeholder/title (now `aria-label="Password"`); the five unlock error lines are now `role="alert"` live regions.
- cp3+cp4 (321c8eec): Accessibility help page `docs/help/settings/accessibility.md` (linked from `docs/help/README.md`), six real harness screenshots in `docs/help/settings/images/`, and `npm test` now also runs `test/*.test.tsx` (the new test would otherwise never run).
- Licence: axe-core is **MPL-2.0**, not MIT as the task said; dev-only, unmodified, never packaged. Recorded in `docs/DEPENDENCIES.md` with jsdom (MIT). `npm audit --omit=dev`: found 0 vulnerabilities.

## Checks (real output)
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx`: tests 6, pass 6, fail 0.
- `npm run typecheck`: clean.
- `npm run build`: succeeded.
- `npm test` (final): tests 2678, pass 2677, fail 0, cancelled 0, skipped 1.
- Harness: `planning/hw.ps1 check planning/app/checks/ux-a11y-b-shots.mjs` produced 6 shots in `planning/app/shots/a11y-b-*.png` (accessibility-80/150/200, empty-home-recent, empty-library, empty-jobs). I viewed the Home, Jobs and 200% shots. One note: "no Home tab" (the app already starts on Home; the shot is Home).

## Limits and deviations
- jsdom has no layout, so colour-contrast and landmark ("region") axe rules were disabled; contrast is covered by the existing AA token tests. Tab order is simulated (focus moves in DOM order unless a handler prevented the default), so it proves the app's own trap/return logic, not Chromium's native tab order.
- axe was run on Home, NamePrompt, Unlock, ProfileDialog and Dialog, not on the SetupWizard, Library or editor (they need `window.api` and stores; not mockable cheaply). Other pages remain unaudited.
- Visual nit seen at 200%: the three checkboxes in Preferences > Accessibility sit in the label column away from their text. Not fixed (styling, outside the checkpoints); follow-up candidate.
- Raw error strings still shown as written (by design per Manager decisions): HomePage/NamePrompt save errors, LockScreen `res.error` passthrough, ProfileDialog `setupNote` (`r.error`). No exhaustive audit was run.

## Follow-ups
Checkbox layout in Preferences > Accessibility; axe over SetupWizard and Library in the harness (real Chromium).
