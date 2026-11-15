Status: done
Overlap-ok: yes (fixes a lane B REACH-22 regression that crashes lane A's app)
Model: opus
Agents: claude-opus
Id: FIX-app-command-bindings-render-loop
Release: 1.6.12
Lane: A
Size: small
Depends: none
Owns: src/renderer/src/App.tsx, src/renderer/src/store/commands.ts, src/renderer/src/components/MenuBar*.tsx, src/renderer/src/components/menu*/**, test/commandBindings*.test.ts, test/commands*.test.ts, planning/reports/FIX-app-command-bindings-render-loop.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; src/shared/automation/**
Patent: none known
Tests: npm run typecheck; the commands/menu test files; harness planning/app/checks/mixer-modulation.mjs 1366x768 must pass again; full npm test + npm run build before the commit

## STATE (updated 2026-11-15 by claude-opus)
Last commit: 484d2db57 (before this fix)
Done: cp1 (MenuBarBindings owns the subscription; Arrangement registers once; jsdom test + control), cp2 (mixer-modulation passAll, mixer-modulation-overlay passAll)
Next action: none (task done; full npm test 5427/5419 pass/0 fail/8 skip, build ok)
Failing: none
Files in progress (uncommitted): none

# Goal (CRITICAL: the app goes blank when a music project is created)
Since lane B commit 06e3de4dd (REACH-22 "menu bind refresh"), `App` calls `useSyncExternalStore(subscribeBindings, getBindingsVersion)`
(src/renderer/src/App.tsx:486). Every command register/unregister bumps the version and re-renders the WHOLE App; an effect
cleanup that calls `registerCommands` -> `endBatch` (src/renderer/src/store/commands.ts:38) notifies again during the commit,
so React throws "Maximum update depth exceeded" (#185) and unmounts the root. Seen 2026-11-15 by claude-opus: in a fresh
profile, Home > New music > Create gives an empty #root; stack: forceStoreRerender <- endBatch <- commitHookEffectListUnmount.
The previously passing check planning/app/checks/mixer-modulation.mjs (passAll at efb7d9303) now fails at its setup step.

## Checkpoints
1. Move the bindings subscription out of App into the smallest component that resolves the menu rows (the menu bar / resolveMenu
   consumer), so a binding change re-renders only the menus, never App or the studios. Keep REACH-22's behaviour (late-registered
   player.* rows appear). If any effect re-registers commands on every render (unstable deps), make it register once (the H2b
   ref pattern App already uses). Done when: a jsdom/unit test mounts the component that subscribes, registers/unregisters
   commands from an effect cleanup, and sees no update loop; the menu shows a late-registered row.
2. Done when `hw.ps1 check planning/app/checks/mixer-modulation.mjs 1366x768` is passAll again and
   `hw.ps1 check planning/app/checks/mixer-modulation-overlay.mjs 1366x768` gets past its setup step.

## Manager decisions
- Root-cause fix only (no try/catch around the store, no error boundary that hides it). One commit, [no major tag].
