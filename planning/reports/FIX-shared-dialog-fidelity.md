# FIX-shared-dialog-fidelity
Agent: claude
Result: partial

## Done (CP1-3), commit 514ae631
- `Dialog.tsx`: optional `icon` ('info'|'warn'|'error') badge, header close button (aria-label "Close", only when dismissible, absent for danger), optional `details` slot.
- `ui.css` dialog block: 2px accent gradient top line (danger: solid danger), footer strip with top divider and tint, badge/close/details styles. Tokens only.
- `Gallery.tsx`: sample dialog shows icon and details row.
- Test: new case in `test/a11yKeyboard.test.tsx` (close button, no close on danger, icon, details, initial focus stays on the input).

## Evidence
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx`: tests 8, pass 8, fail 0.
- `npm run typecheck`: clean. `npm run design:check`: OK (0 allowlisted raw literals).
- `npm test`: tests 2911, pass 2910, fail 0, cancelled 0.
- `npm run build` not run (CP5 asks it before the last commit; deferred with CP4).

## Codex decisions / deviations
- Close x is placed last in DOM order and positioned top-right by CSS: putting it first broke the existing a11y expectation (first tabbable = first body control) and a failed assertion on DOM nodes hung the test run.
- Danger dialogs keep no close x and stay non-dismissible (safer than the board).

## Not done
- CP4 fidelity side-by-sides (Discard, Export-failed, New-project in mirage/light/HC) and `npm run qa:ui` baselines; CP5 build. Follow-up: planning/queue/3445eb-FIX-shared-dialog-fidelity-evidence.md.
