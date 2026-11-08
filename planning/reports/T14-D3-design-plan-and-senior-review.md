Task: T14-D3-design-plan-and-senior-review · Result: done

Changes:
- `planning/designs/d3-plan.md`: full plan plus senior-review section (gitignored working copy).
- `docs/spec/2026-11-01-d3-plan.md`: committed copy (consolidated; section 6 overrides sections 1–5 where they differ). No source code changed.

Commits:
- 0f6b505 Docs: D3 plan (detachable workspaces, monitors, window lifecycle) after senior review

Checks: none run (docs only; no source changes).

Agent findings (senior-engineer, consulted once): verdict "proceed with changes"; the editor-authoritative design is sound.
Blockers, all accepted into the plan:
1. Intents must be applied via `edit(label, d => applyPatches(...))` so `settle()` runs. Replicas receive the editor's final patches. Stale `baseRev` means reject and re-sync.
2. Every non-patch history event (`record:false`, `clearHistory`, undo/redo, load) must publish through one hook as a patch or a snapshot.
3. IPC must be fail-closed. Role comes from the main-process registry, not the URL. Wrap every `ipcMain.*` (index, render, scan, textRender), with a grep test. The text worker gets a minimal allow-list.
4. Lock ordering without acks: broadcast, destroy non-editor windows, then drop keys.
Recommendations accepted:
- Views send no intents during a drag, and coalesce keys are kept.
- Monitors of protected media use editor-supplied URLs only, and are disabled in strict mode.
- No `windows.json` write or restore in a decoy session.
- `flushed` resolves on editor crash.
- Prototype `parent: editor` z-order in D3.4.
- Lock-on-suspend.
- D3.3 split into 3a (protocol, no UI) and 3b (view mode and intents), giving 6 tasks.
Deferred: none.

Deviations / open questions:
- Product-owner decisions:
  - Approve the "main window is the single editor; other windows are replicas that send intents" architecture.
  - Cap of 4 open monitors (hard cap 8).
  - Monitors disabled for protected media in strict mode.
- I first tried a heredoc/`cp` (refused in unattended mode) and switched to Edit/Write. This had no effect on the result.

In-app checks: none (no UI changes).

Manual checks needed: none. The product owner reviews and approves the plan before D3.1.
