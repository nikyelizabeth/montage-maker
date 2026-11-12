# src/renderer/src/navigation — navigation store

## Purpose
The one place where the shown page and the session studio change (ARCH-navigation-store, owner 2026-11-08 17:34 PT).
Every bar, menu, command, shortcut and Home card calls an action of `useNavigation()`; App.tsx renders by its state.

## Public interface
- `navState.ts` (pure): `NavState { page, studioAsk, history }`, `navReduce(state, action)` with actions
  `openPage`, `openStudio`, `enterEditor`, `launch`, `back`; `studioSwitch(want, flags)`, `launchStudio`, `launchPage`;
  selectors `shownStudio`, `musicShown`, `inEditor`, `canGoBack`.
- `useNavigation(flags)` (React): the store for App; actions are stable across renders.

## Invariants
- Nothing outside this module sets page or session-studio state (test/navigationStore.test.ts scans App.tsx).
- A studio switch always shows the editor ('montage'); opening a page never changes the studio.
- Music / Music Video are remembered (saved studio + layouts + windows) only with `musicStudio`; without it the session
  shows a notice for the picked studio and nothing is persisted.
- The Player is a page of this store ('player', OP-2); its queue lives in store/player.ts. The floating player (only for
  "Play next" / "Add to queue" on another page, `shared/playerFloat`) is not a page and never changes page or studio.
- Navigation never changes project content. Persisting the remembered studio stays with App (it owns settings).

## Dependencies
Pure shared contracts (`shared/workspaceMode`, `components/viewTypes`) and React. No IPC, no main/native imports.

## Tests
`node --import ./test/ts-hooks.mjs --test test/navigationStore.test.ts` (every transition).
