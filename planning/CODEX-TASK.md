## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) 1.6.11 plugins: DAW-E2b sandboxed scanner cp1-6
Done: cp1, cp2, cp3, cp4, cp5, cp6
Next action: none in this task; follow-up planning/queue/3520c-DAW-E2c-trusted-scan.md
Failing: npm test previewBgMenu.test.ts:172 PanelMenu hash (pre-existing, lane-B merge 39ae490e, not in Owns); test:native audioServiceNative.test.ts:77 WASAPI devices not ok (environmental, no audio code touched)
Files in progress (uncommitted): none

# Task

Status: done
Output: see git log (1.6.11 plugins: DAW-E2b ... (claude-opus))
Model: opus
Agents: claude-opus
Id: DAW-E2b-sandboxed-scanner
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E2 (done), RH-2b-sandbox-hash-network-cleanup (3519b: sha256File / expectedSha256, stale container helpers)
Owns: native/audio-service/src/PluginScanner.cpp, native/audio-service/src/Sandbox.h (scanner launch helpers only), native/audio-service/CMakeLists.txt, native/audio-service/test/scan_stub.cpp, native/audio-service/README.md, src/main/pluginScanner.ts, src/main/pluginScanIpc.ts, src/shared/plugins/scan.ts, test/pluginScan.test.ts, test/pluginScanRunner.test.ts, test/native/pluginScanNative.test.ts, docs/security/plugin-threat-model.md, docs/help/music/plugins.md, scripts/build-native.mjs, package.json (extraResources/test:native lines only)
Must-not-touch: RtEngine.h / Main.cpp audio callback, the audio service process, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginScan.test.ts test/pluginScanRunner.test.ts test/native/pluginScanNative.test.ts test/native/pluginSandboxNative.test.ts (after npm run build:native); full npm test + npm run test:native + npm run build before the last commit

## Goal
DAW-E2 shipped the out-of-process scanner (one short-lived child per plugin file, timeout, quarantine, no key material, allow-list environment) but the child runs with the user's normal token. The task text requires scanning inside the RH-2 boundary ("scanning untrusted binaries is itself sandboxed"). This task launches each scan under the RH-2 launcher: Less-Privileged AppContainer, Job Object (1 process, memory cap, kill on close, UI limits), explicit handle list, and removes stale container profiles. Security-sensitive: senior-engineer review of the written design BEFORE implementing (docs/security/plugin-threat-model.md section 10), sonnet model for the review.

## Checkpoints
1. Design note (append to docs/security/plugin-threat-model.md, new "Scanner" subsection): how the LPAC child reads the plugin (the plugin file/bundle is NOT container-readable in user folders and LPAC opts out of ALL APPLICATION PACKAGES, so either (a) main copies the plugin file/bundle into a Mirage-owned per-scan staging folder that gets the container ACE (`grantContainerReadExecute`), hashes it, scans the copy, deletes it; or (b) a measured alternative). Name the container (one per plugin path+hash, or one shared "scanner" container: decide and justify), the memory cap (e.g. 1024 MB), the answer channel (inherited pipe in the handle list, never stdio inheritance of other handles), and how a crash/timeout still maps to quarantine. senior-engineer reviews this note. Done when: the note exists and the review verdict + accepted findings are in the report.
2. Native: a launcher mode in mm-plugin-scanner.exe (or a small mm-scan-launcher) that is started by main unsandboxed with the staged path, launches the scanner child via `mmsb::launch` (sandboxed=true, lessPrivileged=true, no capabilities, Job memory cap), relays the child's answer, returns the child's exit code. Done when: pluginScanNative PASS for crash / hang / non-plugin under the sandbox AND a new probe-style line proves the scanner child cannot read a secret file in the user profile (reuse mm-sandbox-probe ideas, no live clipboard/network to outside hosts).
3. Main: `runScanner` uses the launcher; staging copy in a Mirage-owned folder under userData (never %TEMP% shared with other apps), removed after each scan and swept at the next scan after a crash; bundle folders copied with a size cap (e.g. 512 MB) and link/junction refusal. Done when: pluginScanRunner tests cover staging cleanup and size-cap refusal (quarantine reason "too large to scan"), and the env/argv test still proves no key material.
4. Stale containers: after each scan pass remove container profiles of files no longer present or whose hash changed (`removeContainer`, RH-2b helpers). Done when: a unit test covers the name list; a native test line shows a profile created and removed.
5. Real plugins: re-run the optional positive test (MUtility, TONEX) under the sandbox; record which installed plugins scan Sandboxed and which need Trusted in the threat model compatibility matrix (section 9). Done when: matrix rows filled with measured results.
6. Help page: remove the "not yet inside the plug-in sandbox" limit line once true. Report planning/reports/DAW-E2b-sandboxed-scanner.md, CODEX-LOG line, STATE, Status done.

## Manager decisions (made by the builder in DAW-E2, keep them)
- One plugin file per scanner child, 30 s timeout, 256 KiB output cap, at most 2 children at once; crash/timeout/invalid output/no plugins = quarantine with reason; an unchanged quarantined file is never rescanned until the user clears it or the file changes.
- A missing scanner binary is ScannerUnavailableError (an error message), never a quarantine.
- Cache = per-profile `plugincache.json` / `.enc` (registered AppFile, so encryption on/off converts it); corrupt = rebuilt empty; locked = nothing read; decoy = empty list.
- Environment allow-list (Windows basics + standard folders), PATH rebuilt from System32 only; no MM_/MONTAGE_/ELECTRON_ variables.
- Scanner writes its answer to the inherited stdout handle only; the plugin's own stdout/stderr go to NUL.
- Commit rule: "1.6.11 plugins: DAW-E2b ... (claude-opus)" with Co-Authored-By line.
