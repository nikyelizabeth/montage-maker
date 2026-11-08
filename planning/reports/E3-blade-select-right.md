Task: E3-blade-select-right · Result: partial

Changes:
- `src/renderer/src/store/clipEdits.ts`: `splitAt(t, mode)` now takes 'selected' (default, unchanged S behaviour), 'all' (every clip under the playhead in all panels, one undo step) or a single clip ref (blade tool); new `selectFromPlayhead(t, dir, thisRow)`.
- `src/renderer/src/components/TimelineView.tsx`: Ctrl+K, Ctrl+Shift+K, C (blade tool, crosshair cursor, Esc leaves), "Blade all" and "Blade" toolbar buttons, click-to-split in blade mode, menu bindings.
- `src/shared/commands.ts`: `timeline.bladeSelected`, `bladeAll`, `bladeTool`, `selectRight`, `selectLeft`, `selectRightRow`, `selectLeftRow` (no shortcut conflicts: Mod+K, Mod+Shift+K, C were free in the timeline).
- `src/shared/menuModel.ts`: Trim menu entries.
- `docs/spec/2026-11-03-ui-command-map.md`: new command ids listed (a test requires it).
- `planning/queue/3098-prep-1.6.3.md`: E3 release note (per task override).

Commits: 86e4fe3 Timeline: blade across panels and select to the right

Checks: typecheck clean. `test/commands.test.ts` 17/17. Full `npm test` once: 1733 tests, 1732 pass, 0 fail (1 skipped). `npm run build` ok. Full test was run once, not twice.

Agent findings: none consulted.

Deviations / open questions:
- No new unit test: the split logic is the existing `splitClip`; `splitAt`/`selectFromPlayhead` are store functions with no cheap test harness.
- HANDOFF/CHECKLIST not updated (the task doesn't say the step completes; earlier 1.6.3 commits did the same).
- Blade-all does not cut the music track; no right-click menu entries for the select items (Trim menu only). "Select this row" uses the panel id of the selection's anchor across all scenes.

In-app checks: none run (not done in this unattended run).

Manual checks needed: blade across 3 panels with Ctrl+Shift+K and confirm a single Ctrl+Z undoes all cuts; C then click a clip splits it, Esc leaves the tool; Trim menu "Select all to the right of the playhead" and "Select this row…" select the expected clips.
