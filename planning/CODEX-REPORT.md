# FIX-UIREVIEW-DAW-D17-export-dialog: Mix-as dialog fixes (1.6.9)
Agent: claude-opus
Result: done
Commit: 84b84d8a

Journey status: the music export journey's behaviour is unchanged (the dialog builds the same render request); the dialog's layout, controls and command name changed.

Full report: planning/reports/FIX-UIREVIEW-DAW-D17-export-dialog.md (finding table, real test output, deviations).

Summary: "Export as" is now the first field. The explanations moved behind a "?" popover and the help page. The dialog uses the shared Select, TextField and Checkbox, so the qaUi raw-control test passes. Stem modes show the file count from `planStems`. In stems mode the title tag label says it is "same for every stem", because main writes one title to every stem. The command is now "Mix as audio file…", and its description includes mp3, flac and stems. The render button text change is announced with aria-live.
Tests: typecheck clean. Targeted tests (commands, uiReachability): 25/25. qaUi controls test passes. Full `npm test`: 3073 tests, 3072 pass, 0 fail, 1 skipped. `npm run build` OK.
Follow-ups: none new. 3459c takes the shots and 3459c1 re-reviews.
