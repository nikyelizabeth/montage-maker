# FIX-mixer-tools-float-move-resize
Agent: Claude
Result: partial (code + unit tests done; harness check and Mirage/Light 1366x768 shots NOT run)

## What
Undocked Mixer "More tools" panel can now be moved and resized.
- `src/shared/music/mixerTools.ts`: optional `float {x,y,w,h}` in state (additive, parse-safe); pure `clampFloat/moveFloat/resizeFloat/keyStep`, `setMixerToolsFloat/resetMixerToolsFloat`. Dock/Close/reopen keep `float`.
- `src/renderer/src/ui/FloatingPanel.tsx` (new shared helper): header drag (pointer events, ignores buttons), arrow keys on focused header (Shift = 40px), bottom-right grip (drag + arrow keys), double-click header = reset, re-clamp on window resize.
- `Mixer.tsx` uses it; `mixer.css` adds handle/grip styles; `store/mixerTools.ts` now persists on any state change (was mode-only).

## Tests
- `npm run typecheck`: clean.
- `test/mixerTools.test.ts`: 4/4 pass (new float test).
- qaUi + shortcutSnapshot + automation* + uiSecurity*: 113 pass / 0 fail.
- Full `npm test`: 7259 tests, 7247 pass, 0 fail, 12 skipped.

## Not done
- Harness drag/resize/reopen check and Mirage + Light shots at 1366x768 (not run this session). Drag/resize behaviour is therefore verified only by pure-helper tests, not in the real app.
- Panel is untouched on other floats (none migrated).

## Follow-up
Run a harness check: undock, drag, resize, reopen, shots Mirage + Light.
