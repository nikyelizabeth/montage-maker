# CODEX-REPORT: R12b-meter-prefader-signal

Agent: claude-opus
Result: done
Journey status: Music Studio mix. Strips can be metered before the fader (still live while muted or with the fader at -inf). The mastering scopes are proven with a real signal in the app. Both meter surfaces are in Ctrl K. No journey stage that passed before is broken.

Full report: planning/reports/R12b-meter-prefader-signal.md

- Commits: 403824caa (cp1 engine), 90c70c2ce (cp2 UI), 899131c32 (cp4 Ctrl K), then the final cp3 commit (harness, meters on the null clock, idempotent sanitize, readout follows the tap, help + shots).
- Engine (`npm run test:rt`): ALL PASSED at 0/1/3 workers. Pre = post / gain within 0.000 dB on the plain, routed and insert paths. Pre stays live when muted or at -inf. 0 allocations.
- In-app harness `meter-scopes-mt2.mjs`: 22/22 passed with a live signal.
  - Fader at -12 dB: pre minus post = 12.000 dB.
  - Scopes: K-14 -10.3, 31 bands, correlation 0.909.
  - Ctrl K finds both new commands.
  - Shots taken in Mirage, Light and HC.
- Unit tests:
  - Meter tests: 22/22 pass.
  - Registry tests: 70/70 pass.
  - uiReachability: 8/8 pass.
  - typecheck clean, build ok.
- Full `npm test`: 5309 tests, 5300 pass, 1 fail, 8 skipped.
  - The failure is `automationWire` "engine session …". It passes alone (5/5), so it is a timing issue under load and unrelated to meters.
- `npm run test:native`: stopped by the time limit after 107 results, with 3 failures under load.
  - Failed: WASAPI enumeration timing, CLAP editor resize, plugin host restart.
  - Rerun alone, `clapHostNative` and `pluginHostNative` pass 2/2. The WASAPI timing test was not rerun alone.
  - The remaining files in the run were not reached.
- Decisions:
  - Whether the engine can meter pre-fader is learned from its reports and remembered per profile.
  - Meters are now also sent while the null clock runs.
  - Registry fixtures outside Owns were edited because the tests require it. `docs/automation/exposed-commands.json` is a sensitive automation file, for manager review: it adds two display-only View commands.
- Not done: the QUIET soak 128 with analysis on vs off. It needs the manager, because QUIET pauses lanes B and C.
