# FIX-app-command-bindings-render-loop
Agent: claude-opus
Result: done

## Journey status
Music Studio "Home > New music > Create" no longer blanks the app: mixer-modulation (1366x768) passAll again, mixer-modulation-overlay gets past setup and passAll.

## Root cause
Two parts together:
1. `App` subscribed to the command-bindings version (`useSyncExternalStore(subscribeBindings, getBindingsVersion)`, from REACH-22), so every register/unregister re-rendered the whole App and every studio.
2. `Arrangement.tsx` registered its commands in a `useEffect` with **no deps array**, so it unregistered and re-registered on every render. Its cleanup (`registerCommands` → `endBatch` → notify) bumped the version during the commit → App re-rendered → Arrangement re-rendered → effect again → React #185.

## Fix (root cause, no try/catch / error boundary)
- New `src/renderer/src/components/MenuBarBindings.tsx`: owns the bindings subscription and calls `resolve()` in its own render (render-prop). App passes `resolveHeaderMenus` (the former `headerMenus` computation, now a closure) and renders `<Header menus={…}>` inside it. A binding change re-renders only the header/menu row, never App or the studios. REACH-22 behaviour kept: late-registered rows (player.*) appear.
- `src/renderer/src/App.tsx`: removed the App-level subscription and the now-unused imports.
- `src/renderer/src/components/music/Arrangement.tsx`: commands registered once per `inView` change (`[inView]` deps); handlers call the latest closures through a ref (the H2b pattern App uses).
- `docs/MAP.md` regenerated.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/commandBindingsMenu.test.ts test/reach22PlayerAdvanced.test.ts`: tests 5, pass 5, fail 0.
  - new `test/commandBindingsMenu.test.ts` (jsdom): mounts MenuBarBindings + MenuBar next to a component whose effect re-registers on every render: no error, App-level parent renders once, studio renders once; a late registration adds the Compare row to the open menu without re-rendering the parent. Control test: the same registrar under a parent that subscribes (the old App) throws "Maximum update depth" — so the test detects the regression.
- `npm run build`: ok.
- Harness (`planning/hw.ps1 check … 1366x768`): `mixer-modulation.mjs` passAll (13 PASS, export deltas +8.4/-8.4 dB); `mixer-modulation-overlay.mjs` passAll (6 PASS).
- Full `npm test`: tests 5427, pass 5419, fail 0, cancelled 0, skipped 8.

## Deviations
- Codex decision: `src/renderer/src/components/music/Arrangement.tsx` is outside the Owns line, but checkpoint 1 explicitly asks to make any per-render re-registering effect register once; it was the loop's trigger, so it is fixed here (14-line change). `src/renderer/src/components/MenuBarBindings.tsx` matches `MenuBar*.tsx`. The test is `test/commandBindingsMenu.test.ts` (matches `commandBindings*`).
- Not committed: pre-existing dirty paths (planning/* line-ending noise, test/fixtures/ui-feature-inventory.json) were already dirty on entry.

## Re-promotion note (2026-11-20, claude-opus)
The task was promoted again after completion. Verified: fix ba6e05258 is an ancestor of HEAD; the bindings subscription lives only in `MenuBarBindings.tsx:17` (none in App), `Arrangement.tsx:634` still registers with `[inView]` deps. Re-run `test/commandBindingsMenu.test.ts`: tests 2, pass 2, fail 0. No code change, no new task. Result: done.

## Follow-ups
None required. The mixer-modulation-overlay shots/host param list follow-up (3712db) can now run.
