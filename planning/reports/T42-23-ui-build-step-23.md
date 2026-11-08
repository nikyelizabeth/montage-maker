Task: T42-23-ui-build-step-23 (plan task 23 = S1) · Result: done

Changes:
- `test/uiSecurity.test.ts` (new, 9 tests): lock-screen command/palette emptiness, every command requires `unlocked`, Security and capability-gated commands, static descriptors, `mayWrite`/`mayRestore` table, source audits (persistState gated, decoy presets in memory only, `window-state.json` touched only by startup read + persistState, saveLayout before closeViews in `beginLinger`, editor `close` writes state first), title-update blocking on every editor/workspace/monitor window, two-userData isolation.
- `src/main/monitorWindows.ts`: panel-monitor windows now block `page-title-updated` (found by the title audit: the page set `document.title` to a scene label).
- `docs/SECURITY.md`: new section "Menus, command search and window layout".
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: S1 recorded, next S2.

Commits: 483ef2d UI: plan task 23: security and profile integration pass (S1)

Checks: `npm run typecheck` clean. `test/uiSecurity.test.ts` 9/9; `commands`, `windowState`, `decoy`, `windows` tests 38/38. Full `npm test`/`build` not run (not a stage end; S2 does it).

Agent findings: none consulted (S2 does this).

Deviations / open questions:
- No separate `commandsSecurity.test.ts`; its table is in `uiSecurity.test.ts` plus the existing `commands.test.ts`.
- Several checks are source-text audits because main-process code imports Electron and cannot be run in unit tests.
- Open Recent in decoy/hidden-profile sessions, menu rebuild after unlock and the macOS locked menu were checked by reading code only (unchanged behaviour, not re-tested in the app).

In-app checks: none (no UI change).

Manual checks needed: lock the app and confirm no menu or Command Search appears; in a decoy session confirm saved layouts disappear after the session.
