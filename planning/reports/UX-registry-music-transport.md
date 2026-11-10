# UX-registry-music-transport (audit F15) — Report
Agent: Claude
Result: partial

## What
- Added registry commands `music.toStart`, `music.record`, `music.loopIn`, `music.loopOut` (src/shared/commands.ts, tiers + surfaces in commandOrganisation.ts, rows in docs/spec/2026-11-03-ui-command-map.md). No default keys (G4).
- `src/renderer/src/components/music/TransportBar.tsx` binds them while mounted (latest-closure refs, like InstrumentFreeze) and the four buttons now call `runCommand`.
- Regenerated test/fixtures/ui-feature-inventory.json (`npm run ui:inventory`: 205 commands, "no missing menu items or shortcuts") and docs/MAP.md.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/commandSearch.test.ts`: 28 tests, 28 pass, 0 fail (the command-map doc test failed first for the new ids, then passed after the doc rows were added).
- Full `npm test`, build and in-app shots were NOT run in this session.

## Deviations / Codex decisions
- Browser "Ctrl+N" text was not changed: BrowserView.tsx:815 handles Ctrl+N inside the Browser as New Browser window, so the menu text is correct there. The audit row looks outdated.

## Not done (remain F15)
- track Mute/Solo/Arm, Add group/return, Library selection actions, Browser Back/Forward/Reload/New tab commands; step 3 (render buttons from registry label/enabled state).
- Follow-up queue file not written; remaining F15 work is not in the task's stated "Done when" (inventory regenerated; Music rows drop).
