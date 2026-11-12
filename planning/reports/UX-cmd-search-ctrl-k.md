# UX-cmd-search-ctrl-k
Agent: Claude
Result: done (harness key check not run — see Not done)

## What
OP-1: Ctrl+K opens Command Search everywhere; timeline "Blade at playhead (selected clips)" moves to Ctrl+B; Ctrl+Shift+P stays as a second key.
- `src/shared/commands.ts`: `search.open` = `Mod+K`, also `Mod+Shift+P`; `timeline.bladeSelected` = `Mod+B`.
- `TimelineView.tsx` `editKey`: legacy blade branch now `Ctrl+B` (and `Ctrl+Shift+K` for blade-all); plain Ctrl+K no longer blades, so it can reach Command Search. Registry action `timeline.bladeSelected` calls `editKey('b', true)`.
- Fixtures updated deliberately (G4, manager-approved): `test/fixtures/shortcut-snapshot.json` and `ui-feature-inventory.json` — exactly the two default changes (search.open shortcut/also, bladeSelected shortcut).
- Help: keyboard-shortcuts, appearance, first-run pages say Ctrl+K / Ctrl+B.

## Checks
- Ctrl+B free before the change: grep of src found no registry command or key handler using Ctrl/Mod+B (only keymap preset "color-timeline", which itself assigns Mod+B to bladeSelected; Mod+Shift+B browser.bookmarksBar and Shift+B player.compareAudio are different chords).
- User keymap: overrides are stored per command, so a user's custom binding is kept; only defaults moved. Video-NLE preset still maps bladeSelected to Mod+K and search to Mod+F (both explicit overlay, no conflict; keymap.test passes).
- On-screen "Ctrl K" text (Header, HomeTopBar, status strip) already said Ctrl+K.
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/shortcutSnapshot.test.ts test/uiReachability.test.ts test/commands.test.ts test/keymap.test.ts`: 45 tests, pass 45, fail 0.
- `npm test` (full): tests 3436, pass 3435, fail 0 (one non-pass is a skip, not a failure).

## Not done
- In-app harness key walk (Ctrl+K in Video/Music/Music Video/Home, Ctrl+B blade) was not run this session; coverage is the registry/snapshot tests. Suggest a UIREVIEW or harness pass.
- `npm run build` not run (no build-affecting change beyond TS, typecheck clean).
- docs/MAP.md was already dirty on entry (runner), not committed.
- Historical docs (RELEASE-1.6.x, specs) still mention Ctrl+Shift+P / Ctrl+K blade as history.
