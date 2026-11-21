# M87-AE2-soak report

Agent: Claude
Result: partial

## What was done (manager decision 2026-11-21 14:44 UTC: no device soak)
- Owner not present (no planning/OWNER-PRESENT): Solo 3rd gen and QUIET treated as NOT available. planning/QUIET not created, hw.ps1 soak-rt not run.
- `npm run test:adaptive` (offline-vs-live parity prototype, headless, no device) output:

```
parity: real-time only vs adaptive (blocks 64 / pre 2048)
  frames 96000, tracks 8 (lanes 6), demoted pulls 0
block invariance: pre blocks 256 / 1024 / 4096 vs 64
  pre 256: first differing frame -1, max diff 0, demoted 0
  pre 1024: first differing frame -1, max diff 0, demoted 0
  pre 4096: first differing frame -1, max diff 0, demoted 0
underrun: a stalled worker never blocks the audio thread
  empty-ring pull took 0.0 us
switch: lane -> real time with a pre-rolled fresh chain
  pre-roll  1024 frames (21 ms audio): prepare 0.23 ms, max |diff| 0.083, last frame >1e-6 after switch: 16380
  pre-roll  4096 frames (85 ms audio): prepare 0.87 ms, max |diff| 0.0072, last frame >1e-6 after switch: 13533
  pre-roll 16384 frames (341 ms audio): prepare 3.10 ms, max |diff| 2.35e-06, last frame >1e-6 after switch: 1302
ALL PASSED
```

## Caveats
- Dependency `M87-AE2-ui` (planning/queue/5101g2-AE2-ui.md) is still queued; there is no flagged-on adaptive path in the app. The parity result above covers the AdaptiveSched.h prototype only, not the shipped path.
- The switch test shows a residual difference after a lane-to-real-time switch with a fresh chain (max diff 0.083 at 21 ms pre-roll; 2.35e-06 at 341 ms). Sample-accurate parity at switch time therefore needs a long pre-roll; this is a risk for the AE-2 UI task.
- Not run: soak-rt, typecheck/npm test/build (no code changed).

## Device soak
Untested (owner not present). Follow-up queued: planning/queue-hold/M87-AE2-device-soak-owner.md.

## Flag default recommendation
Keep the adaptive flag OFF. No soak evidence and the UI path is not built.

## Commits
Docs/planning only; see git log for "M87-AE2-soak".
