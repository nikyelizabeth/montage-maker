## STATE (updated 2026-11-12T00:20 by claude-opus)
Last commit: (this commit) fix runner autocheck typecheck (test/pluginScanRunner.test.ts:137 container string|null), after 819fab87
Done: cp1, cp2, cp3, cp4 (stubs measured; real plugins -> 3520d), cp5, autocheck fix (typecheck ok, pluginScanRunner 17/17)
Next action: none in this task; follow-ups queued: 3520c1-UIREVIEW-DAW-E2c, 3520d-DAW-E2c2-trusted-scan-real-plugins (needs manager-scheduled MM_REAL_PLUGIN_TESTS=1 run)
Failing: none
Files in progress (uncommitted): none (test/fixtures/ui-feature-inventory.json was dirty on entry, not mine, not committed)

# Task

Status: done
Output: e4410a9f, 819fab87, autocheck fix commit
Model: opus
Agents: claude-opus
Id: DAW-E2c-trusted-scan
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E2b-sandboxed-scanner (done)
Owns: native/audio-service/src/PluginScanner.cpp, src/main/pluginScanner.ts, src/main/pluginScanIpc.ts, src/shared/plugins/scan.ts, src/renderer/src/components/music/PluginBrowser.tsx and src/renderer/src/store/plugins.ts (Trusted action + confirmation only), src/preload/index.ts (one new plugins:* call only), test/pluginScan.test.ts, test/pluginScanRunner.test.ts, test/native/pluginScanNative.test.ts, docs/security/plugin-threat-model.md, docs/help/music/plugins.md
Must-not-touch: native/audio-service/src/Sandbox.h launch/broker semantics (mm-sandbox-test must keep passing), src/shared/sandbox/policy.ts trust rules, RtEngine.h, Main.cpp audio callback, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginScan.test.ts test/pluginScanRunner.test.ts test/native/pluginScanNative.test.ts test/native/pluginSandboxNative.test.ts (after npm run build:native); full npm test + npm run test:native + npm run build before the last commit

## Goal
DAW-E2b moved every plugin scan into the RH-2 sandbox (threat model 5.2). Measured: real plugins do not scan there yet (TONEX: module load refused, Win32 5; MUtility: no answer within 60 s), so they stay quarantined with no way forward for the user. Add the Trusted path for scanning, matching the plugin trust levels (threat model section 4): the user can scan one quarantined plugin as **Trusted** after the same confirmed warning used for hosting, and scans of `sandbox-refused` entries are retried automatically once the LPAC load fix (3530b) changes the scanner.

## Checkpoints
1. Design note (threat model 5.2, "Trusted scan"): launcher `--trusted` mode = `mmsb::launch` with `sandboxed = false` (restricted token, Job kill-on-close, 1024 MB, 1 process, explicit handle list), still staged copy + answer pipe; refused while any protected profile is unlocked or in a decoy session (same rule as Trusted hosting); the confirmation text names the plugin, vendor and says it can read the user's files. senior-engineer (sonnet) reviews. Done when: note + verdict in the report.
2. Main + UI: a "Scan as Trustedâ€¦" action on a quarantined row whose reason is `sandbox-refused` or `timeout`, through the shared confirm dialog; the cache entry records `trustedScan: true` (parseEntry accepts it, old caches still load). Done when: runner tests cover refused-without-confirmation, refused-while-protected-unlocked, and an ok Trusted scan via the fake launcher.
3. Retry after a scanner change: entries quarantined `sandbox-refused` are rescanned once when the scanner binary's SHA-256 differs from the one stored with the entry (not on every pass: a plugin can exit 67 itself, review 2026-11-11). Done when: a unit test shows rescanned-once on a changed scanner hash and skipped on an unchanged one.
4. Native: pluginScanNative runs MUtility/TONEX Trusted (when installed) and records the result in the compatibility matrix (section 9). Done when: matrix rows updated with measured results.
5. Help page + real harness screenshot of the confirmation, report, CODEX-LOG line, STATE, Status done.

## Manager decisions (made by the builder in DAW-E2b, keep them)
- Every scan is sandboxed by default; a failed sandboxed scan is never retried unsandboxed automatically.
- Launcher failures are reported only on the launcher's own stderr (`MMSB-LAUNCH-FAILED`, exit 70); a plugin's own exit 70 is a crash.
- `sandbox-refused` (exit 67) is an ordinary quarantine; the user clears it or the file changes.
- Per-scan random container names (`MontageMirage.Scan.<32 hex>`), remembered in `<userData>\plugin-scan\containers.json` before launch, swept after each pass.
- Staging under `<userData>\plugin-scan\<random>`, 512 MB / 10 000 files / depth 16, links refused, removed after each scan and swept at the next pass.
- Commit rule: "1.6.11 plugins: DAW-E2c ... (claude-opus)" with Co-Authored-By line.


## Runner automatic check FAILED (2026-11-11T22:31:25)
After commit(s) b933431..819fab8: typecheck exit 1, lint:boundaries exit 0. Log: planning/logs/autocheck-A-20261111-223124.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

