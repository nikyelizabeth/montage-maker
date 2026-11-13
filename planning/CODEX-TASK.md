## STATE (updated 2026-11-12T17:30 by claude-opus)
Last commit: (this commit) 1.6.10 release: FIX-release-native-build-asio-off
Done: cp1 reproduce (C1060 out of heap in fresh ASIO-off build), cp2 fix (out-of-heap retry with _CL_=/MP2 + --build-dir/--asio-off/--cl-mp), cp3 proof (fresh build ok, test:native 106/0 fail/2 skip, normal build ok), cp4 commit + report
Next action: none (task done); runner re-queues R-1.6.10.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see CODEX-LOG (single commit)
Model: opus
Agents: claude-opus
Id: FIX-release-native-build-asio-off
Release: 1.6.10 (release blocker, manager 2026-11-12 15:52)
Lane: A
Size: medium
Depends: none
Owns: native/audio-service (CMakeLists, sources: only what the ASIO-off build needs), scripts/build-native.mjs, test/
Must-not-touch: native/third_party, any ASIO SDK file, planning/release-auto.ps1

## Goal
R-1.6.10 attempt 2 (planning/logs/release-1.6.10-20261112-152952.log) passed preflight, backup, merge and npm ci, then STOPPED at `npm run build:native` (exit 1) in the clean MAIN checkout with ASIO forced OFF (`$env:MM_ENABLE_ASIO = ''`, no ASIO SDK). The transcript has no compiler output. develop builds fine in dev worktrees, which normally build with ASIO ON, so the likely cause is code added since v1.6.9 (multicore ParallelGraph, plugin host/editors E3-E5, PDC E6, isolation E6b, automation E7, HW-SCARLETT round-trip, mc_bench) that does not compile or link with ASIO off, or a new file/dependency that exists only in dev worktrees (gitignored/untracked) or only in the persistent build cache.

1. Reproduce exactly: set MM_ENABLE_ASIO to empty and build into a FRESH build directory (do not reuse native/audio-service/build). If scripts/build-native.mjs has no option for a separate build dir, add one (env MM_NATIVE_BUILD_DIR), defaulting to today's behaviour. Capture the first compiler/linker errors in the report.
2. Fix the cause with the smallest change: guard ASIO-only code with the existing ASIO define, add any missing tracked file, or make CMake not depend on untracked/local-only files. Never add ASIO SDK files.
3. Prove: fresh ASIO-off build passes; `npm run test:native` passes on it; normal (ASIO-on, existing build dir) build still passes. Also check `git status --porcelain --ignored native/` for files the build needs that are not tracked, and list them.
4. Commit ("1.6.10 release: FIX-release-native-build-asio-off ... (Claude)"), report planning/reports/FIX-release-native-build-asio-off.md with the error and the fix, Status: done.
