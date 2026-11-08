Task: T42-15-ui-build-step-15 (plan task 15 = H8, contextual toolbars + prefs) · Result: done

Commit a00932c "UI: plan task 15: contextual toolbar (H8)". Montage-only toolbar (Save, Import, Folder, Text, Effects, Audio, Focus) from `shared/toolbarModel.ts`, `UiPrefs.toolbar`, Preferences > Toolbar + Reset, icon-only fallback before a third row. Typecheck clean; toolbar/commands/headerLayout/menuItems tests pass; in-app 9/9 (`planning/app/checks/t42-15-run.mjs`, shots `planning/app/shots/t42-15-*.png`). Full report: `planning/REPORT.md` at the time of this task.
