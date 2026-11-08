# FIX-shared-dialog-fidelity-evidence2
Agent: claude
Result: done

## What
- CP1/CP2 (earlier commit): `planning/app/checks/ux-dialog-fidelity-shots.mjs`, 9 shots (3 dialogs x mirage/light/hc), 9 side-by-sides `planning/reports/fidelity/dialogs-*.png`.
- CP3: compared the side-by-sides with DialogsV1. D1 accent line, D2 icon badge + close x, D3 divider + tinted footer strip, D4 details slot are all present in the app. No ui.css change needed.
  Left, by design: footer labels/order (app: Save / Don't save / Cancel vs board Discard/Keep editing), Save is an accent primary not danger (not a danger dialog), app message text is larger only because the shot is 2560 wide scaled. Export failed: no real Dialog shows export errors (inline ErrorNotice in JobsPanel), so the nearest real one (About) was shot; no new dialog invented.
- CP4: `npm run qa:ui -- --matrix=smoke` first run: 2 fails, both profile dialog (`profile-mirage-1366x768@100` 1.20%, `profile-light-1366x768@100` 2.61%) = the intended shared-Dialog change. Baselines refreshed (profile-* only committed), rerun: PASS (pass 143, fail 0, untested 5, blocking 0).
- `npm test`: tests 2911, pass 2910, fail 0, skipped 1. `npm run build`: built OK.

## Notes / Not done
- The `--update-baselines` run rewrote many other qa-ui PNGs (re-render noise; the worktree already had unrelated modified shots on entry). Only the 12 profile baselines were committed.
- qa:ui was run on the smoke matrix, not pr (90 min limit).
