# DAW-E5 plugin editor windows — report

Agent: claude-opus
Result: partial (follow-up planning/queue/3550a-DAW-E5a-native-editor-surface-and-wiring.md, UI review 3550a1)

## Journey status
No journey stage changes yet: plugin editors cannot be opened in the app until 3550a (needs plugins running in the service, 3530a). No passing journey stage touched.

## Readiness check (Track B)
- The native host (`mm-plugin-host`) is headless JUCE with processing on its main thread and no editor code; the stub gain VST3 has no editor. Hosted plugins are not yet in the running audio service (3530a queued), and LPAC plugin load is a known limit (3530b). So the native editor surface and the in-app checks cannot be built or run in this task. Codex decision: split; build the reviewed design and all main/shared logic now with tests, keep the IPC and UI out until the surface exists (no unused channel, no fake feature).

## What / why
1. Design: docs/spec/2026-11-05-plugin-host-design.md section 15 "Editor windows (DAW-E5)": host-owned native top-level window (never parented into Electron), docked = parked list / detached = shown, per-project placement file `plugineditors.json`, IPC editor-role only, lock/logout ordering, staged native work.
2. senior-engineer review (sonnet): **proceed with changes**. Blockers accepted and written into section 15: (a) project identity per entry (file grouped by project record id, caps per project); (b) `closeAll()` never writes, save happens before `closeViews()`; (c) generic title unless the project is known unprotected and the session is not decoy/locked, title cleaned and capped. Recommendations accepted: defer IPC handlers to the follow-up; test that no `plugin:editor:*` channel is in any view allowlist; `windows.json` never accepts pluginEditor; preferred display in clampBounds; re-fit parked entries; clamp host rects; cap + idempotent registry; drop entries on slot removal / project close. Native follow-up items (message loop thread split, DPI v2, resize constraints, tool-window style, no shortcut forwarding, destroy windows before host kill on lock, editorClosed on host death, LPAC GUI limit) copied into 3550a.
3. Code:
   - NEW `src/shared/plugins/editorWindows.ts`: `editorKey`/`parseEditorKey`, `EditorWindows` registry (open idempotent, park, close, hostMoved with untrusted-rect checks, refit, dropMissing, snapshot, clear), `parseEditorLayout`/`serializeEditorLayout`/`withProjectEditors` (version 1, per project, caps 64/32, unknown dropped), `restorableEditors` (hostable slots only, clampBounds with saved display preferred), `editorTitle`.
   - NEW `src/main/pluginEditors.ts`: `PluginEditorBroker` (show/park/close/hostMoved/hostClosed/displaysChanged/slotsChanged/save/restore/closeAll) over an injected `EditorSurface`; `UNAVAILABLE_SURFACE` refuses with `host-has-no-editor`. Not wired into index.ts / IPC yet (3550a).
   - docs/MAP.md regenerated.
   Touched modules: core (src/shared/plugins), services (src/main), docs/spec. Contracts read: src/main/README.md, MAP; windows.ts allowlists unchanged.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/pluginEditors.test.ts`: tests 15, pass 15, fail 0 (keys, registry, monitor recovery incl. parked, untrusted host rects, per-project layout round trip/caps, windows.json refuses pluginEditor, restore filter, titles, broker lock/no-project refusal, unavailable surface, save-before-closeAll, no writes/restores in decoy/locked/protected/unknown sessions, relaunch restore on the remaining monitor and not in another project, display change + slot removal, IPC allowlists).
- `node --import ./test/ts-hooks.mjs --test test/windows.test.ts test/workspace.test.ts test/pluginState.test.ts ...`: tests 39, pass 39, fail 0.
- `npm run typecheck`: clean. `npm run lint:boundaries`: same pre-existing WARNs, "ratchet ok". `npm run docs:map:check`: "docs/MAP.md is current."
- Full `npm test` / build not run: task not finished (rule: once before the last commit of the task; 3550a runs them).

## In-app checks
Not run: no editor can be shown yet (see Readiness). Both checks are checkpoint 5 of 3550a. Multi-monitor unplug remains a manual user check.

## Follow-ups
- planning/queue/3550a-DAW-E5a-native-editor-surface-and-wiring.md (native editor, service relay, main wiring + IPC + storage app file, dock list UI, in-app checks, help).
- planning/queue/3550a1-UIREVIEW-DAW-E5a.md.

## Deviations
- Section 15 is placed before "## 13. Open items" in the spec (kept the open-items list last).
- Entry tree had unrelated dirty planning/* files (not committed).
