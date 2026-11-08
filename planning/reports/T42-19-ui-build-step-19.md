Task: T42-19-ui-build-step-19 (plan task 19 = W1b) · Result: done

Changes:
- `src/shared/setup.ts`: `SetupDraft.startup` (window opening mode), `STARTUP_LABELS`, validated in `cleanDraft`, read in `draftFrom`, written to `ui.window.startup` (other window prefs kept) in `applyDraft`, listed in `setupChanges` / `setupOverview`.
- `src/renderer/src/components/SetupWizard.tsx`: select on the Interface step.
- `src/main/workspaceWindows.ts`: `reclampEditor()` runs on `display-removed` / `display-metrics-changed`. It skips maximized, fullscreen and minimized windows.
- `test/setup.test.ts`: one new test.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: updated.
- Decoy geometry rule: already done in W1a (`editorStartup` reads in every session, only writes are gated by `mayWrite`). No code change.

Commits: 2475d50 UI: plan task 19: Setup window option, editor re-clamp on display events (W1b)

Checks: typecheck clean. `setup.test.ts` + `windowState.test.ts`: 16/16 pass. Full `npm test` / build not run (not a stage-end task).

Agent findings: none consulted.

Deviations / open questions: none.

In-app checks: none run (the Setup option and the display re-clamp were not exercised in the app).

Manual checks needed: open Setup > Interface and confirm the new select saves and takes effect on the next start. Plug or unplug a monitor while the window is windowed on it and confirm it moves back onto a visible display.
