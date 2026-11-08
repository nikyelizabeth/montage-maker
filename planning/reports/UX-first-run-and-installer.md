# UX-first-run-and-installer (partial)
Agent: Claude
Result: partial (checkpoint 1 done; 2-7 split into 3435h3/3435h4 follow-ups)

## Checkpoint 1: dialog audit
Shared system exists: `src/renderer/src/ui/Dialog.tsx` (role=dialog, aria-modal, focus trap, Esc, focus return, window-capped size). Two populations:

### Already on shared `Dialog` (29 files, status: migrated; still to verify button order / danger style / size S-M-L)
TimelineView, PreferencesDialog (also has a legacy `.modal` at line 41, see below), LibraryBackup, ScriptDialog, StorageDialog, UpdatesDialog, PanelAddDialog, MediaDuplicatesDialog, JobsCleanup, ModelDialog, WorkspacePresetDialog, AddAccountDialog, SignOutDialog, RestoreBackupDialog, AudioOriginalsNotice, DiagnosticsReportDialog, ShortcutsDialog, InspectorShell, OnlineAssistantSettings, UpdateSettingsSection, ProjectProtection, ProtectionDialogs, RenderDialog, LibraryTransfer, LibraryView, SplitView, PasteAttributesDialog, UnsavedDialog.

### Legacy `.modal-backdrop`/`.modal` (to migrate; file:line)
| Owner component | Location | Notes |
|---|---|---|
| App.tsx (alertdialog) | 2144 | no Esc handling |
| App.tsx Audio device setup / MIDI | 2178 | Esc on backdrop only, inline maxHeight |
| AssignDialog | 25 | no role, no aria |
| BrowserMediaDialog | 109 | aria-modal=false (non-modal on purpose?) decide |
| CommandSearch | 60 | Ctrl K palette: keep as palette variant, not Dialog |
| ConvertView | 620 | no role |
| ExportSetup | 225 | export dialog, Esc only on backdrop |
| HomePage | 121, 180, 197 | name prompt, profile, third modal |
| InstallUpdateFlow | 112 | update/install flow, alertdialog |
| LayoutDesigner | 165 | no role |
| LibraryView picker | 189 | role ok, no trap |
| PerformanceDialog | 318 | no role |
| PreferencesDialog | 40 | inline style |
| ProfileManagerDialog | 421 | security flow: presentation only |
| RelinkDialog | 21 | no role |
| SecurityDialog | 102 | security flow: presentation only |
| SetupWizard | 315, 802 | wizard + intro, replaced by onboarding (cp4) |
| SmartPanel | 53 | |
| Thumb full preview | 201 | lightbox, keep as viewer variant |
| ThumbnailDialog | 179 | |
| TitlesDialog | 31 | no role |
| UpdateNotice | 33, 75 | what's new |

### Inline confirms/popovers (not modal; keep, but use danger style + named object)
PageMedia "Before you download" (162), PanelMenu (361), PanelVisibility (137), QuickView (161), LibraryView take-others-out (2174), StorageDialog delete backups (218), ContextMenu title-prompt, KeyframeControls popover, MarkersPanel, PlayerDock, TourOverlay (non-modal by design).

### Located in 3435h3b cp3 (2026-11-07, Claude)
| Item | Result |
|---|---|
| Crash notice | `CrashNotice.tsx` renders `DiagnosticsReportDialog`, already on shared `Dialog`. Nothing to migrate. |
| New Music | `music/NewMusicDialog.tsx` already on shared `Dialog` (Cancel/Create, Create focused). Nothing to migrate. |
| Lock/unlock | `LockScreen.tsx` is a full-window gate (`.lock-screen`), not a dialog; deliberately kept as its own surface (security flow, presentation only). Documented variant. |
| New Project | No dialog exists: the action creates immediately; the only prompt is the HomePage name prompt (migrated in cp2). |
| Splash window | No splash window exists in `src/main` (grep for "splash" finds nothing). To be created in cp4. |
| Installer pages | Out of scope here (3435h3c). |

### 3435h3b cp5 evidence (2026-11-07, Claude)
`planning/app/checks/ux-dialogs-shots.mjs` (run via planning/hw.ps1 check) opened six shared-Dialog screens from the menu bar in Mirage and Light and wrote 12 PNGs to `planning/app/shots/dlg-<theme>-<n>-*.png`: Preferences, Performance, Storage and cache, Security, Profile, Keyboard shortcuts. Viewed Mirage Performance and Light Security: single dialog, title, scrim, focus ring and primary button correct in both themes. First run stacked dialogs because Esc on `document` does not close them (the check now sends Esc to the focused element); a hover tooltip is visible in two shots (harness hover, not a defect).
Splash (cp4): `planning/app/checks/ux-splash-shot.mjs` (real non-hooks start, captures the splash, times start-up) was written but its run did not finish within 200 s and was stopped; no splash screenshot or timing exists yet. Unit tests (splashHtml, windows) pass.

## Not done this session
Checkpoints 2-7 (dialog migration, splash, onboarding, start routing, installer, help). Reason: size is large; only the audit was completed before stopping. See follow-ups `planning/queue/3435h3b-UX-first-run-dialogs-and-splash.md` (cp2-3) and `3435h3c-UX-first-run-onboarding-and-installer.md` (cp4-7).

No code changed, no tests run (audit only).
