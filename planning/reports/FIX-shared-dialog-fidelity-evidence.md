# FIX-shared-dialog-fidelity-evidence
Agent: claude
Result: partial

## Done
- CP3 (partly): `UnsavedDialog.tsx` (Discard / "Save changes to X?") now passes `icon="warn"`. Commit a1f39f17.
- Finding: Export failed is not a Dialog. `JobsPanel.tsx` shows job errors as an inline `ErrorNotice`, so there is nothing to give `icon="error"`/`details` there. Not invented.

## Evidence
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx`: tests 8, pass 8, fail 0.

## Not done
- CP1/2/4: no harness shots, side-by-sides or qa:ui baselines. Reaching the Discard dialog needs a dirty project and the renderer exposes no store handle to the harness (only `window.__mmPreview`), so a UI-driven check has to be written and debugged. Full `npm test` / `npm run build` not run this session.
- Follow-up: planning/queue/3445eba-FIX-shared-dialog-fidelity-evidence2.md.
