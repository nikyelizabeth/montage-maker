# UX-registry-music-track-actions-b (audit F15 remainder) — Report
Agent: Claude
Result: partial

## Done: checkpoint 1
- Registered `browser.back`, `browser.forward`, `browser.reload`, `browser.newTab` (src/shared/commands.ts; tiers/surfaces in commandOrganisation.ts). Bound in App.tsx (`browserTabAction`: opens the Browser page, acts on the active tab like the toolbar buttons; New tab = `browser.do('open')`).
- Registered `library.addToProject` and `library.favorite`, bound in `LibraryView.tsx` (`registerCommands`, only while the Library page, not a picker, is mounted). They act on the current selection with the same calls as the action bar buttons.
- No default keys (G4). Toolbar and tab-strip buttons keep direct handlers; Ctrl+N text in BrowserView untouched.
- docs/spec/2026-11-03-ui-command-map.md lists all six ids; `npm run ui:inventory` (216 commands, "no missing menu items or shortcuts") and `npm run docs:map` regenerated.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/commandSearch.test.ts`: tests 28, pass 28, fail 0.
- Full `npm test`, build and in-app shots not run (small registry change; full suite due before the last commit of the stage).

## Not done: checkpoint 2 (Codex decision: deferred)
`commandState` needs the CommandContext built only in App.tsx; TransportBar (also in the pop-out) cannot reach it, and engine-ready / can-record state has no CommandContext field. Doing it needs a new shared command-context store, a new shared pattern, so it is queued for manager OK: planning/queue/3500a0d-UX-registry-music-transport-state.md.

## Manager: delete
None.
