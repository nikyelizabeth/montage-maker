Agent: Codex
Result: done

Journey status: routine validation no longer opts into installed third-party VST3 plugins; creator UI and product scanner/host behavior are unchanged.

Acceptance: installed-plugin compatibility scanning and harness copies require exact MM_REAL_PLUGIN_TESTS=1, skip output explains enabling, stub/security checks remain unchanged, typecheck/full tests/native tests pass.
Touched modules: test/native (test/README.md), planning/app checks (planning/app/README.md), task-required planning policy, generated docs/MAP.md. Read docs/MAP.md and module contracts before editing.

What/why: the native compatibility matrix does not discover or run installed plugins without opt-in. Both DAW-E2 harnesses keep their stub checks but copy MUtility only on opt-in; the Ready assertion uses the same guard. This prevents routine scans from starting installed Melda code that can open a kernel-not-found dialog. CURRENT-RULES gets the required manager-scheduled/owner-OK restriction.

Codex decision: include uireview-daw-e2-themes.mjs beyond the listed Owns because the task explicitly requires EVERY check loading real installed third-party plugins to be opt-in and this duplicate harness copied the same MUtility binary. No product code, stubs or sandbox assertions changed. No significant-risk architectural/security design change; independent review gate not applicable.

Verification (actual output):
- npm run typecheck: exit 0, tsc --noEmit.
- npm test: exit 0, tests 3874; suites 3; pass 3871; fail 0; cancelled 0; skipped 3; todo 0; duration_ms 93429.8227.
- Targeted native test --test-name-pattern="compatibility matrix": exit 0; tests 1, pass 0, fail 0, skipped 1. "real installed plugin tests disabled; enable with MM_REAL_PLUGIN_TESTS=1 (manager scheduled with owner OK)".
- Mocked-filesystem execution of each harness guard: "PASS daw-e2-plugins.mjs: unset/0/true skip installed plugin; exact 1 opts in (mocked filesystem, no plugin loaded)" and same PASS for uireview-daw-e2-themes.mjs. No installed plugin was loaded for this verification.
- node --check on both harnesses: exit 0.
- docs:map:check initially: "docs/MAP.md is stale. Run npm run docs:map and commit the updated map." Regenerated with npm run docs:map (1719 inventoried files); recheck: "docs/MAP.md is current." exit 0.
- git diff --check on changed test/check/MAP files: exit 0.

No app screenshots needed: only test/check execution policy changed; real-plugin opt-in deliberately not run without owner OK. The native run waited for lane B hardware lock before starting.

Pre-existing worktree changes: complete entry listing is FIX-real-plugin-tests-opt-in-entry-status.txt. Preserve all of them, including existing task/log/rules changes. Stage only our added rules/log lines against HEAD; leave task STATE/status as runner handoff in the already dirty task file. Only new test/check/MAP/report changes are committed.

- powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 test-native: exit 0; tests 86; suites 0; pass 84; fail 0; cancelled 0; skipped 2; todo 0; duration_ms 44288.8208. Installed compatibility matrix skipped with opt-in reason; stub crash/hang, secret denial, junction confinement and profile cleanup tests passed.

Follow-ups: none; scope and all required checks completed. No processes started by this task remain running.
Commit: see git log subject "test: real VST3 plugin tests are opt-in (owner saw Melda dialogs) (Codex)".

Raw full command logs (local temporary artifacts): C:\Users\nickh\AppData\Local\Temp\mm-real-plugin-opt-in-evidence.
