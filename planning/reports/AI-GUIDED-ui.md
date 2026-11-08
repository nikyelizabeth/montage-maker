Task: AI-GUIDED-ui · Result: partial (everything built and committed; two of the in-app export-check cases could not be driven)

Commit: 6f1b6b9 AI: guided creation and pre-export checks in the UI
Checks: typecheck clean; guided 9/9, montagePlan 7/7, preExport 7/7; full suite all pass (1207 tests, one decoy-test fix along the way); build OK.
In-app: form path and real-model path both PASS (+60.0 s exactly, one Undo restores 53 s / 3 scenes); export dialog section and Phone quick choice PASS; loudness IPC PASS with real numbers. NOT driven in-app: export dialog with a missing file and a too-loud track (no audio test media), and the "Ready to export?" chat button. See planning/REPORT.md for the full text at the time of writing.
Shots: planning/app/shots/ai-guided-*.png
