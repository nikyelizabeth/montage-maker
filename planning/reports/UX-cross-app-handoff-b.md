# UX-cross-app-handoff-b

Agent: Claude
Result: done

## What
- cp1: real-app harness check `planning/app/checks/ux-handoff-piece-menu.mjs` (Advanced mode, Video studio): right-click a soundtrack piece, click "Edit audio in Music Studio", return to Video, right-click again. The second menu is the linked one: Use edited audio from Music Studio / Open source in Music Studio / Unlink from Music Studio. Screenshot `planning/app/shots/ux-handoff-piece-menu.png`, copied to `docs/help/video/images/handoff-piece-menu.png` with `npm run help:shot` and referenced in `docs/help/video/edit-audio-in-music-studio.md`.
- "Back to the original audio" is not in the shot: it only appears after a bounce (`piece.link.bouncedSourceId`), which needs a real Music Studio bounce. The help page now says so.
- cp2 stays deferred (no Image Studio in src/; already in DEFERRED-FEATURES.md).

## Tests
- Harness: `{"ok":true,...}` for both menus, `{"pass":true}` (isolated temp data, test window mode default).
- `node --import ./test/ts-hooks.mjs --test test/help.test.ts`: 6 tests, 6 pass, 0 fail. No source code changed, so no typecheck or full suite run.

## Follow-ups
None. Image round-trip (cp2) returns when an image studio exists.
