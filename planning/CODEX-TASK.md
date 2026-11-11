# Task
Status: done
Model: sonnet
Id: FEATURE-splash-on-every-launch-min-2s
Release: next private build (owner request 2026-11-10 17:22 + 19:28 â€” still missing in dev-6)
Requested: 2026-11-10 20:08
Lane: A
Overlap-ok: yes
Size: small
Depends: none
Owns: src/main/pickerRole.ts + src/main/pickerPage.ts + src/main/windowHandoff.ts (splash before the picker only), src/main/splashHtml.ts, src/main/ipcGuard.ts (splash window helpers only), src/main/index.ts (splash timing only), tests, planning/app/checks/, planning/reports
Must-not-touch: the picker -> profile hand-off logic (3495a2, verified), unlock/keys/encryption, profile storage

# Goal (owner's words)
"I didn't see the splash screen. It should always show, just for a couple of seconds." The previous two tasks (3495a, 3495a2) did not add it: the app now starts in the PICKER process, which has no splash; 3495a2 even made the profile process skip its splash on hand-off.

## Required
On every real launch (not under test hooks / test sizes): the approved splash (planning/mockups/splash/splash-animation-preview.html â€” title on top, M below, progress bar as the horizon under the M, banded mirage reflection, gradient sweep, white status text; static with reduced motion) shows for **at least 2 s** (SPLASH_MIN_MS = 2000 in one place), then the picker appears **in the same place** with the same dark background (no gap, no white frame, no jump): either the splash is rendered first inside the picker window and cross-fades to the tiles, or a splash window is shown and the picker window is revealed under it at identical bounds before the splash fades. The profile process keeps skipping its splash on hand-off (do not reintroduce a second splash).

## Checkpoints
1. Implement as above; picker start is never slower than max(2 s, picker ready).
2. Harness check (extend planning/app/checks/ from 3495a2): launch -> sample windows every ~17 ms -> PASS only if a splash is visible for â‰¥ 2000 ms from first window, then the picker at the same bounds with no gap; screenshot at +500 ms (splash) and after (picker).
3. Unit test for the minimum duration (fake timers) + reduced-motion path. typecheck, full npm test; report with the check output verbatim.
