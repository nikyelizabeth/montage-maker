# FIX-mixer-tools-float-move-resize
Agent: claude
Result: done

## What
Undocked Mixer "More tools" panel is now movable (drag header or arrow keys, Shift = bigger steps), resizable (bottom-right grip, arrow keys), clamped to the window (also on window resize), remembered per profile in the mixer tools state, reset by double-clicking the header. Implemented via the shared `src/renderer/src/ui/FloatingPanel.tsx` (commit fb96dcef9).

## Checks
- typecheck clean; full `npm test` 7259 pass / 0 fail (earlier commit).
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`: tests 113, pass 113, fail 0.
- Harness `planning/app/checks/mixer-tools-float-ui.mjs` (after `npm run build`, 1366x768): moved true, resized true, onScreen true, remembered true (rect 819,77 520x420 -> 519,197 600x480, identical after Dock + re-Undock).
- Shots: planning/app/shots/mixer-tools-float-mirage-1366x768.png, mixer-tools-float-light-1366x768.png (Light viewed: panel inside window, grip visible, text readable).

## Not done
Other themes not shot (task asked Mirage + Light only).
