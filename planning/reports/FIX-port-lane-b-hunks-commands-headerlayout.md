# FIX-port-lane-b-hunks-commands-headerlayout
Agent: Claude
Result: done (with the deferred test hunks listed below)

## Ported onto develop (identical to lane-b)
src/shared/commands.ts
- NeedKey: new `studio:music+combined`, `studio:not-music`; updated `music-studio` comment.
- `needHidesCommand`: cases `studio:music+combined`, `studio:not-music` (same text as lane-b).
- `music-studio` -> `studio:music+combined` on every music.* (except file.newMusic / studio.*), piano.*, window.popOut* command.
- `workspace.montage` + `media.importFiles` / `importFolder` / `fromLibrary` now need `studio:not-music`.
- Already on develop and identical: audio-engine / music-record-target needs, library.*, browser.back/forward/reload/newTab, music transport/track commands, helper extraction.
- `git diff lane-b -- src/shared/commands.ts` now differs only in `player.open` `shortLabel: 'Player'` (a develop change after the merge-base, not a lane B hunk).

test/commands.test.ts: comment hunk (studio:music+combined); music-transport test uses `studio: 'music'` (as lane-b).
test/headerLayout.test.ts: relaxed `mid.assistant || overflow.includes('assistant')` assertion at 1200 (superset, passes on develop).
test/studioNav.test.ts (outside Owns, deviation): added `MUSIC_TRANSPORT_TRACK` allowlist, verbatim from lane-b. It was already failing on develop HEAD (`no DAW command is registered before it works`).
test/fixtures/ui-feature-inventory.json + planning/reports/UI-FEATURE-INVENTORY.md regenerated with `npm run ui:inventory` (216 commands, no missing).

## NOT ported (depend on other lane-b files; they apply cleanly later)
- test/commands.test.ts `menu('media').slice(0, 5)` expectation: needs lane-b `src/shared/menuModel.ts` (adds media.fromLibrary + music.importMidi to Media).
- test/headerLayout.test.ts `right cluster per workspace (F9)` hunk: needs lane-b `src/shared/headerLayout.ts` (rightItems no Undo outside montage; studioBarLayout Undo width).
These two will still conflict/need the lane-b source files; they apply together with those files.

## Evidence
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/commands.test.ts`: 21 pass, 0 fail.
- Full suite (`--test-reporter=dot`, all test/*.test.ts, *.tsx, ui/*): all dots, no failures, exit 0 (first run had the one studioNav failure above, fixed).
