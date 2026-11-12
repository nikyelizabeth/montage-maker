# FEATURE-splash-on-every-launch-min-2s
Agent: Claude
Result: done

## What / why
The app starts in the picker process, which had no splash, and the profile process skips its splash on hand-off, so users never saw it. Now every real picker launch shows the approved splash for at least `SPLASH_MIN_MS` = 2000 (one place: `src/main/splashHtml.ts`).

- `src/main/pickerRole.ts`: `startSplash()` creates the existing script-free splash (same page and reduced-motion handling as the profile process). The picker window is created hidden, painted, and held until the splash has been visible 2 s (`holdUntil`); it is then shown and the splash fades out (`closeSplashWindow`). No splash on a return from a profile window (`--mm-from`) or under test hooks. Start time is max(2 s, picker ready).
- `src/main/ipcGuard.ts` `createPickerWindow`: new optional `holdUntil` promise (a rejection still reveals the window).
- `src/main/splashHtml.ts`: `SPLASH_MIN_MS`, pure `splashRemainingMs`.
- The profile process still skips its splash on hand-off; hand-off logic untouched.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/splashHtml.test.ts test/splashWindow.test.ts`: 8 pass, 0 fail (new test for the minimum; reduced-motion path was already covered by the existing "reducedMotion omits SMIL sweep" test).
- `npm run typecheck`: clean.
- Full `npm test`: tests 3612, pass 3607, fail 0, skipped 5. `npm run build`: ok.

## In-app check (planning/app/checks/feature-splash-min-2s.mjs, real launch without test hooks)
```
PASS sampler produced samples with a visible app window {"samples":406,"withWindow":305}
PASS first visible window is the splash (small) {... "w":456,"ht":278 ...}
PASS splash visible for >= 2000 ms {"splashMs":2266,"fromFirstWindowMs":0}
PASS picker window appears after the splash {"pickerAtMs":2110}
PASS no gap (no sample without a visible window between splash and picker) {"gaps":0}
PASS picker window is larger than the splash {"pk":[1116,708],"sp":[456,278]}
PASS splash is gone once the picker has settled {"winsAtEnd":[[1116,708]]}
ALL PASS (7)
```

## Deviations / not done
- Screenshot at +500 ms: the splash is script-free with no DevTools port, so CDP cannot capture it; the window sampler (bounds/visibility every ~15 ms) is the evidence instead. The picker's own look is unchanged.
- The splash is a small centred window and the picker is larger, then the picker is revealed over it and the splash fades (the task's second option); the picker bounds are unchanged.
- The auto-open path (single profile, picker skips its window) still gets the profile process's own splash, as before; it was not changed.

## Follow-ups
None.
