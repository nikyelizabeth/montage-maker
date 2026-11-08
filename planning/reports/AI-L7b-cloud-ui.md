Task: AI-L7b-cloud-ui · Result: partial (all built and committed; the consent-dialog Cancel step could not be driven from here, see below)

Changes:
- `src/shared/assistant/cloudUi.ts` (new): pure UI logic: `canAskOnline`, `showCloudSettings`, `cloudOfflineReason`, `cloudErrorText`, `cloudTooLarge`, `validateCloudForm`, `CLOUD_CHANGED_EVENT`.
- `src/renderer/src/components/OnlineAssistantSettings.tsx` (new): "Online assistant (optional)" section in Preferences (no separate "Settings > AI" page exists). Hidden when `cloud:status.available` is false.
- `PreferencesDialog.tsx`, `App.tsx`: render the section; App mirrors `ai.cloud.enabled` into its own settings copy so a later renderer save does not undo main's saved switch.
- `store/assistant.ts`: `sendCloudQuestion` (digest without protected items, size pre-check, error mapping).
- `AssistantPanel.tsx`: "Ask online" checkbox only when on + key saved; Send goes online; "Waiting…" instead of Stop.
- `test/cloudUi.test.ts` (new): 5 tests.

Commits: 7239fb8 AI: L7b: online assistant settings and panel UI

Checks: typecheck clean; cloudUi, cloud, ai-settings tests 21/21 pass; build ok. Full `npm test` not run.

Agent findings: none consulted.

Deviations / open questions: see REPORT.md (same content). Cancel in the native consent dialog was not driven (OS key input refused in unattended mode); main-side Cancel is covered by cloud.test.ts.

In-app checks: settings section, key save, panel toggle, send opens consent (screenshots `planning/app/shots/ai-l7b-04-settings.png`, `-05-key-saved.png`, `-06-panel.png`, `-07-consent-pending.png`): pass. Native Cancel: not done.

Manual checks needed: Cancel in the native dialog; guest and decoy sessions hide the section.
