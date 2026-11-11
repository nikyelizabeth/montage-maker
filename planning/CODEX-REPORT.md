# CODEX-REPORT: DAW-E2b-sandboxed-scanner

Agent: claude-opus
Result: done

Journey status: Music Studio › Plugins (behind `musicStudio`). Scans still complete without crashing, but now run inside the RH-2 sandbox. Real plugins (TONEX: module load refused; MUtility: timeout) are listed as quarantined with a reason until 3530b (LPAC load) and 3520c (confirmed Trusted scan). No other journey changed.

Plugin scanning inside the RH-2 sandbox:
- Design: threat model section 5.2, reviewed by senior-engineer (approve with changes, all taken).
- Staged copy under `<userData>\plugin-scan\<random>` (512 MB, 10 000 files, depth 16; links refused).
- `mm-plugin-scanner --sandbox` launcher: random per-scan LPAC container, delete-before-create, self-hash `expectedSha256`, Job 1 process / 1024 MB, answer pipe as the only inherited handle.
- Launcher failures reported only on its own stderr. Exit 67 = load refused. Containers are remembered before launch and swept after every pass.

Tests:
- Runner + scan: 18/18.
- pluginScanNative: 6/6. T1 for the scanner child: a user-profile file through a junction is access denied, the staged copy is readable. Container created, then removed by the sweep after a kill.
- mm-sandbox-test: ALL PASSED.
- Full npm test: 3846 tests (3842 pass, 1 fail, 3 skipped). The failure is pre-existing: `previewBgMenu.test.ts` PanelMenu hash, broken by lane-B merge 39ae490e.
- test:native: 86 tests (84 pass, 1 fail, 1 skipped). The failure is `audioServiceNative` WASAPI device listing: environmental, no audio code touched.
- typecheck, build and build:native ok; MAP regenerated.

Follow-up: planning/queue/3520c-DAW-E2c-trusted-scan.md.
Full report: planning/reports/DAW-E2b-sandboxed-scanner.md.
