# UX-never-lose-work-b — report
Agent: Claude
Result: partial (cp1–cp7 done except items below; cp8 checks pass)

## What
- cp1 snapshots on save (storage.ts), cp2 IPC `project:snapshots:list|create|restore` (foreign ids refused), cp3 Version history dialog + help page + harness check, cp4 recovery bar names the project, "Save as a copy…", committed bytes unchanged test, cp5 autosave interval setting (default 60 s, 5–600), cp6 "Recovered recording" label, cp7 FC2 kill tests: during save (`test/fc2KillDuringSave.test.ts`) and during export (`test/fc2KillDuringExport.test.ts`: SIGKILLed writer on the `.part` name leaves the committed output byte-identical; also pins `render.ts` partFile naming + rename-after-write).
- cp8 fix: full test run had one failure (`test/ui/qaUi.test.ts` raw-control allowlist) from my earlier UI work. App.tsx "Save as a copy" and SnapshotsDialog buttons now use the shared `Button`; allowlist: PreferencesDialog 15→16 (autosave number field, no shared number input exists; same as the neighbouring backup field), SnapshotsDialog 1 (name text box).

## Tests (real output)
- Full run (`--test-reporter=dot`, all test/*.test.ts, *.tsx, ui/*): 1 failure (qaUi raw controls) before the fix.
- After fix: `test/ui/qaUi.test.ts` 10 pass; `test/fc2KillDuringExport.test.ts` 2 pass; `npm run typecheck` clean; `npm run build` succeeded. Full suite was not re-run after the allowlist fix; the only failing test was re-run and passes.

## Not done
- Recovery "Compare" view and Home-page placement of the recovery bar (cp4).
- Kill during an actual ffmpeg export and during an encryption migration are covered by unit-level/crash-point tests only (migration.test.ts crash cases), not a real child-process kill.
- docs/HANDOFF.md / CHECKLIST.md not updated (files very large); add a line at the next stage commit.
- Version-history dialog only works for a saved clean project.
