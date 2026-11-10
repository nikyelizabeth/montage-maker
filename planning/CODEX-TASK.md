## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (FIX-double-login-screen-dev-build)
Done: cp1-4 (root cause = home page then unlock screen both list tiles; fixed with startRoute 'unlock')
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: FIX-double-login-screen-dev-build
Release: next private build (owner bug report 2026-11-10 14:47, dev build 1.6.9-dev.3)
Requested: 2026-11-10 14:50
Lane: A
Overlap-ok: yes
Size: small
Depends: none
Owns: src/renderer/src/components/AppStartupGate.tsx, LoginTiles.tsx, src/renderer/src/store/appGate.ts, src/renderer/src/store/profileGate.ts, src/main (startup / splash / window-show ordering only), tests, planning/reports
Must-not-touch: encryption/keys, profile storage format, unlock logic semantics

# Goal (owner's words)
"When starting the dev build there were two login screens: it said Nicole / Guest, I clicked Nicole, then the same thing again on a new screen."

## Checkpoints
1. Reproduce on develop (packaged-like start: splash enabled, dev channel, Labs defaults) with the background test-window harness; capture the sequence of windows/screens and the gate state transitions (appGate/profileGate). Candidates: splash window hand-off showing the editor before the gate settles; editor window created twice; profile picker rendered by both AppStartupGate and the login page; dev "separate development profile" Labs path re-opening the picker after a profile copy; single-instance lock not held so a second instance opened.
2. Fix the root cause so the profile picker appears exactly once per start (and once after Lock). Never weaken: locked profiles still require unlock; guest still works.
3. Regression test: start â†’ pick profile â†’ assert the picker is not shown again and only one editor window exists (unit test on the gate + harness check).
4. typecheck + full npm test; report with root cause.

## Owner 2026-11-10 14:52 (hard rule)
The fix must never cause hidden profiles to be shown on any login/profile picker. Add an assertion to the regression test: with a hidden profile present, the single picker shown lists only visible profiles.
