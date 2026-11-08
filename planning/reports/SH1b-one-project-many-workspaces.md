Task: SH1b-one-project-many-workspaces · Result: partial

See planning/REPORT.md (same content). Commit 1387174. Full npm test 1557 tests, 1556 pass, 0 fail; typecheck and build clean.

Partial because no switcher UI was built (Music/Combined don't exist and `musicStudio` is off; a visible switcher would be inert). The model, derived `kinds`, opaque preserved `music` section, `ui.workspaceMode`, empty-state logic, Home `startIn`, lifecycle spec and roadmap docs are done and tested.
