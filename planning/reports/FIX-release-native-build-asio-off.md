# FIX-release-native-build-asio-off — report

Agent: claude-opus
Result: done
Release: 1.6.10 (release blocker)

## Journey status
No journey change (build tooling only). Unblocks R-1.6.10.

## Error (reproduced)
Fresh build dir `%TEMP%/mm-native-asio-off`, ASIO forced off (`npm run build:native -- --asio-off --build-dir=...`):

```
juce_SystemStats_windows.cpp(651,32): error C1060: compiler is out of heap space [...\mm_host_stub_busy.vcxproj]
  (compiling source file '.../JUCE/modules/juce_core/juce_core.cpp')
juce_gui_basics_4.cpp(90,1): error C1060: compiler is out of heap space [...\mm_host_stub_busy.vcxproj]
juce_ArrayBase.h(410,1): error C1060: compiler is out of heap space [...\mm_host_stub_busy.vcxproj]
native build failed (exit 1)
```

These were the only errors: no compile or link error in project code, and nothing specific to ASIO.
Cause: a fresh or near-fresh MSVC build compiles every JUCE unity file for each of about 20 JUCE targets under JUCE's
`juce_recommended_config_flags` `/MP` (one `cl.exe` per core). When the machine is already busy (lanes building
or testing at the same time), compiler memory runs out. Dev worktrees build incrementally, so they almost never compile
that many JUCE files at once. The release builds in the main checkout with a cache from 1.6.9, and the many new
targets since then (host stubs, plugin host/editor, PDC, mc_bench, ...) amount to a near-fresh build. The failure depends on load:
a second fully fresh build (`%TEMP%/mm-native-asio-off2`) on a quieter machine passed first time (all 21 exes).

Checked and ruled out:
- ASIO-only code: `MM_ASIO_BUILD` guards in `src/Main.cpp` (makeType/backendStatus) are correct.
- Untracked or local-only files: every `src/`/`test/` file named in CMakeLists.txt and every `#include "..."` is tracked.
  `git status --porcelain --ignored native/` lists only `build/`, `build-ninja/`, the gitignored ASIO SDK folder
  (only used when MM_ENABLE_ASIO=1), JUCE `webview-interop/dist/` (not used: JUCE_WEB_BROWSER=0) and a stray
  `src/PluginHost.cpp.tail.txt` (untracked note file, not referenced by the build). The build needs none of them.

## Fix (scripts/build-native.mjs only; no CMake/source change)
- `buildRelease()`: if `cmake --build` fails with C1060 / "out of heap space" (or C3859/C1076), retry the incremental build
  once with `_CL_=/MP2`. Options in `_CL_` are appended after JUCE's `/MP`, so the cap takes effect. Objects that already built are kept. Used
  by both the quick path and the configured path.
- Reproduction options (task cp1): `--build-dir=<dir>` / env `MM_NATIVE_BUILD_DIR` (default unchanged:
  `native/audio-service/build`; the Ninja fallback uses `<dir>-ninja`), `--asio-off` (ignores MM_ENABLE_ASIO),
  `--cl-mp=<n>` (caps compiler parallelism from the start, the same `_CL_` mechanism).
- test/asioBuildConfig.test.ts: 2 structural tests (options, out-of-heap retry with the cap).

Codex decision: retry with a cap instead of always building with fewer compilers. Normal dev builds keep full speed, and only an
out-of-memory failure pays the slower path. release-auto.ps1 is Must-not-touch, so the fix lives in build-native.mjs, which
the release already calls.

## Evidence
- Fresh ASIO-off build #1 (`%TEMP%/mm-native-asio-off`, old script): FAILED with the C1060 errors above.
- Fresh ASIO-off build #2 (`%TEMP%/mm-native-asio-off2`, new script): exit 0, 21 exes in Release/ (no OOM, so no retry needed).
- The capped path compiles: temporary comment edit in test/mc_bench.cpp, then `npm run build:native -- --asio-off --cl-mp=2 --build-dir=%TEMP%/mm-native-asio-off2`
  recompiled `mc_bench.cpp` and linked `mm-mc-bench.exe` with `_CL_=/MP2`, no warnings or errors (edit reverted; git shows mc_bench.cpp clean).
  I could not watch the cap working directly, because normal MSBuild output does not print the cl command line.
- `npm run build:native -- --asio-off --cl-mp=2` (default dir, the release configuration): exit 0. That dir was already ASIO-off and up to date.
- `npm run test:native` on that ASIO-off build: `tests 108, pass 106, fail 0, cancelled 0, skipped 2` (skips: real ASIO driver open
  needs MM_ASIO_OPEN=1; real installed plugins need MM_REAL_PLUGIN_TESTS=1).
- `npm run build:native` (normal, no flags, existing dir): exit 0. This worktree's default build is ASIO-off. I could not run an
  ASIO-on build here: env-prefixed commands are refused in this session, and MM_ENABLE_ASIO is not set in the agent environment.
  The script's ASIO-on code path is unchanged apart from the `--asio-off` override.
- `node --import ./test/ts-hooks.mjs --test test/asioBuildConfig.test.ts`: 8/8 pass. `npm run typecheck`: ok. `npm run docs:map` regenerated
  (the old MAP was stale: test/foundations has 2 tracked files, the old MAP said 3).

## Follow-ups / notes
- docs/spec/2026-11-09-asio-integration.md could mention `--asio-off` / `--build-dir` (outside this task's Owns; proposal only).
- If R-1.6.10 still OOMs after the capped retry, run it in QUIET mode (no other lane building). The new
  `logs/build-native-<ver>-*.log` will show the "retrying with compiler parallelism capped" line.
- Manager: delete `%TEMP%/mm-native-asio-off` and `%TEMP%/mm-native-asio-off2` (fresh build dirs, about several GB).

## Commits
See CODEX-LOG line (single commit).
