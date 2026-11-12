# DAW-E2b-sandboxed-scanner — report

Agent: claude-opus
Result: done
Release: 1.6.11 (lane A)

## Journey status
Music Studio › Plugins (behind `musicStudio`): scanning still completes for every file and never crashes the app. Change: each scan now runs **inside the RH-2 sandbox**. Measured consequence on this PC: real plugins do not scan inside the LPAC yet (TONEX: load refused; MUtility: timeout), so they are listed as **quarantined with a reason**. Before this task they were listed as OK (scanned with the user's token). Nothing hosts plugins yet: the DAW-E3 host has the same LPAC load limit (3530b). The way forward for plugins the user trusts is the follow-up `planning/queue/3520c-DAW-E2c-trusted-scan.md`. No other journey touched.

## What and why
DAW-E2 scanned plugin files out of process but with the user's normal token. The RH-2 requirement is that scanning untrusted binaries is itself sandboxed. Touched modules: native plugin scanner (`native/audio-service/src/PluginScanner.cpp`, CMake, test stub), main-process scanning (`src/main/pluginScanner.ts`, `src/main/pluginScanIpc.ts`), the shared scan contract (`src/shared/plugins/scan.ts`: three quarantine reasons), plus docs. `Sandbox.h` is unchanged; its launch semantics are reused as-is.

- **cp1 Design** (docs/security/plugin-threat-model.md, new section 5.2 "Scanner"). Main copies the scanner exe and the plugin file or bundle into `<userData>\plugin-scan\<random>\`, a Mirage-owned folder (never %TEMP%, never a profile folder). The installed `mm-plugin-scanner.exe --sandbox <stage> <container> <staged plugin>` runs unsandboxed as the **launcher**. It deletes any profile with that name and creates a fresh one, grants read+execute on the stage folder only, and hashes its own image as `expectedSha256` so the staged copy must be identical. It then launches the copy with `mmsb::launch`: LPAC, no capabilities, Job (1 process, 1024 MB, UI limits, kill on close), and only the answer-pipe write end inherited (`--answer <handle>`). The launcher relays the answer, deletes the container and exits with the child's code.
  - Container: one **random** name per scan.
  - Reporting: launcher failures go only to the launcher's stderr (`MMSB-LAUNCH-FAILED`, exit 70). Exit 67 means the module load was refused inside the LPAC.
- **senior-engineer review (Sonnet): approve with changes, all taken.**
  - Blocker 1: a plugin could forge exit 70. Now a launch failure counts only with the launcher's own stderr line.
  - Blocker 2: deterministic names would reuse stale profiles. Now random names, with delete-before-create.
  - Exit 67 can also be forged. It is now an ordinary quarantine, not retried on every pass.
  - Other fixes taken: staging root refused if it is a link or junction; caps of 10 000 files and depth 16 added alongside 512 MB; a stage folder is never reused and is removed on every path; std handles are cleared instead of relying on NUL; the launcher closes its pipe write end right after launch.
  - Deferred: hashing the staged plugin copy (no consumer until DAW-E3 hashes the binary it loads); an explicit environment block built by the launcher (main's allow-list already applies).
- **cp2 Native.** Launcher, child and `--remove-containers` modes are in `PluginScanner.cpp`. The child calls `LoadLibraryExW` on the binary first; error 5 exits 67. A new SECRET stub plugin tries to read `%TEMP%\mm-scan-secret.txt`. New native test lines prove T1 for the scanner child (below).
- **cp3 Main.**
  - `runSandboxedScan`: stages the copy (refuses links → `unsafe-bundle`, size/count/depth → `too-large`), records the container name before launch, always removes the stage.
  - `prepareStagingRoot` / `sweepStages`: leftovers are removed at the start of the next pass.
  - `runScanner` now reads stderr for the launcher marker.
  - IPC: `plugins:scan` uses only the sandboxed path.
- **cp4 Stale containers.** `containers.json` is written (serialised) before each launch. `sweepContainers` runs `--remove-containers` after every pass (also on cancel or failure) and forgets names reported `removed` or `absent`. Its parser accepts only well-formed `MontageMirage.Scan.<32 hex>` names.
- **cp5 Real plugins.** Compatibility matrix (section 9) filled with measured rows (below).
- **cp6** The help page (`docs/help/music/plugins.md`) no longer has the "not yet inside the sandbox" line. It now explains the sandbox, the caps, and that many plug-ins cannot be read inside the sandbox yet. Native README updated. MAP regenerated.

## Codex decision(s)
- No automatic unsandboxed fallback, even though real plugins currently fail inside the sandbox. This is the safest option: a sandbox that a plugin can opt out of by failing is no boundary. A user-confirmed Trusted scan goes in follow-up 3520c.
- A file the staging copy cannot read (for example EACCES on the original) is quarantined as `sandbox-refused` with the error code, rather than failing the whole pass.
- The new reasons are additive in cache version 1. An older build reading a cache that contains them treats the cache as corrupt and rebuilds it empty. That is acceptable for a rebuildable scan cache.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/pluginScanRunner.test.ts` + `test/pluginScan.test.ts`: **18/18 pass**. The 4 new sandboxed tests cover:
  - staging under the root, then removed;
  - bundles copied whole, and a new container name on every scan;
  - size cap (bytes and files) gives "This plugin is too large to scan." with nothing launched;
  - a junction inside a bundle gives `unsafe-bundle`;
  - leftover stages are swept;
  - a junctioned staging root is refused;
  - a forged exit 70 is a crash, while the launcher's stderr line gives ScannerUnavailableError;
  - exit 67 gives `sandbox-refused`, and the pool continues;
  - env/argv carry no key material and no MM_/MONTAGE_/ELECTRON_ variables, and argv is exactly `--sandbox stage container staged-plugin`;
  - containers are remembered and swept, and a hostile containers.json is filtered.
- `test/native/pluginScanNative.test.ts` (after `npm run build:native`): **6/6 pass**, output:
  - `sandboxed { 'Crashes On Scan.vst3': quarantined 'This plugin could not be read inside the plugin sandbox.' ..., 'Not A Plugin.vst3': quarantined 'No plugin was found in this file.' }`, then `KNOWN-LIMIT plugin module load refused inside the LPAC (3530b)`.
  - `bundle {"kind":"sandbox-refused",...}`
  - `unsandboxed control {"kind":"crash","detail":"exit code 6210279"}`: the SECRET stub reads the secret (0x5EC2E7) without the sandbox. Sandboxed it gives `sandbox-refused`: the stub never runs.
  - **T1 for the scanner child:** `same bytes inside the stage: {"kind":"ok","plugins":[]}` vs `user-profile file through a junction: {"kind":"sandbox-refused"}`. The container is access-denied to `C:\Users\nickh\AppData\Local\Temp\mm-scan-secret-*` but can read the staged copy.
  - Containers: `killed run {"kind":"timeout","detail":"scan cancelled"} profile seen: MontageMirage.Scan.7766…`, then `sweep { removed: ['MontageMirage.Scan.7766…'], absent: [...] }`, and the `%LOCALAPPDATA%\Packages\<name>` folder is gone. After a normal exit the launcher has already deleted it (`absent`).
- `test/native/pluginSandboxNative.test.ts` (hostile probe): **ALL PASSED** (T1–T7, hash, stale containers).
- Full `npm test`: **tests 3846, pass 3842, fail 1, skipped 3.** The failure is pre-existing on develop and not caused by this task:
  - `test/previewBgMenu.test.ts:172` "Must-not-touch: panel context menu source hash" expects `d69504c2…` but gets `02b6a938…`.
  - Neither hashed file (`PanelMenu.tsx`, `panelMenu.ts`) is modified in this working tree. The last change came from lane-B merge 39ae490e after lane B recorded the hash.
  - It needs a lane-B/manager fix (refresh the recorded hash if that PanelMenu change was intended).
- `npm run test:native`: **tests 86, pass 84, fail 1, skipped 1.** The failure is `audioServiceNative.test.ts:77`: `ctl.devices('wasapi-shared')` is not ok, and it failed again on a rerun (4/5).
  - That test lists real WASAPI devices. This task touched no audio-service, protocol or device code (Must-not-touch respected), and RH-2c had it passing earlier today.
  - So it looks like current device state on this PC (another lane or app holding audio, or a device change). Please re-check in QUIET mode.
- `npm run build`: ok. `npm run docs:map`: "Generated docs/MAP.md (1699 inventoried files)".

## In-app checks / screenshots
None. The UI is unchanged: the same quarantine rows, with new reason texts, rendered by the existing component. The help text change is text-only. A screenshot of the Trusted confirmation belongs to 3520c.

## Compatibility matrix (measured 2026-11-11, build 26300)
| Plugin | Unsandboxed scan | Sandboxed scan |
|---|---|---|
| MUtility 15.01 (bundle) | ok, 1 effect 2/2 | timeout (no answer within 60 s) |
| TONEX 1.9.3 | ok, 1 effect | load refused (Win32 5) |
| test stubs (file and bundle) | crash / hang / secret read, as designed | load refused (Win32 5) |
Hint for 3530b: a text file in the stage is readable to the container (LoadLibrary gives error 193, not 5). The denial therefore happens when the module is mapped as an image, not when the file is opened. MUtility apparently gets past the load (no 67) and then hangs.

## Follow-ups
- `planning/queue/3520c-DAW-E2c-trusted-scan.md`: confirmed Trusted scan for quarantined `sandbox-refused`/`timeout` rows; one automatic retry of `sandbox-refused` when the scanner hash changes (after 3530b).
- Manager: `test/previewBgMenu.test.ts` hash broken on develop by lane-B merge 39ae490e (not in this task's Owns).
- Manager: `audioServiceNative` WASAPI device listing failing on this PC; re-check in QUIET mode.

## Deviations
- The checkpoint 2 secret proof uses the scanner child's own file open through a junction, not plugin code. Plugin code cannot run inside the LPAC yet (3530b). The SECRET-stub test is in place and will prove it with plugin code once loading works.
- Dirty planning/ paths on entry (runner/manager files: CURRENT-RULES.md, CODEX-LOG-C.md, CODEX-TASK-C.md, app/shots/*, etc.) were left uncommitted.
