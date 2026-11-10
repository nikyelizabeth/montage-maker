## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this commit) 1.6.10 plugins: DAW-E2 cp4 IPC + Plugin Browser + help + notices (prev daeb6ca8 cp3, abdb043f cp1-2)
Done: ALL. cp4 (src/main/pluginScanIpc.ts musicStudio-gated editor-only IPC, lock cancels scan; preload api.plugins; store/plugins.ts; PluginBrowser.tsx dialog via Tools > Plugins... (music.pluginBrowser); help docs/help/music/plugins.md + image; VST3 SDK notice; harness:plugins 9/9; full npm test exit 0, typecheck, build OK), cp3 (native/audio-service/src/PluginScanner.cpp JUCE headless VST3, stdout answer channel, plugin stdio -> NUL; crash/hang stub DLLs test/scan_stub.cpp; CMake + build-native + extraResources + SBOM + test:native; test/native/pluginScanNative.test.ts 3/3 incl. real MUtility/TONEX), cp1 (src/shared/plugins/scan.ts: strict scanner-output parsing, cache doc, quarantine, browser rows; test/pluginScan.test.ts 5/5), cp2 (src/main/pluginScanner.ts: one child per file, 30 s timeout, 256 KiB output cap, allow-list env/no key material, crash/timeout/invalid -> quarantine, pool of 2, folder validation, bundle listing without following links, plugincache .json/.enc load/save with corrupt->rebuild and locked->nothing read; 'plugincache' added to AppFile; test/pluginScanRunner.test.ts 8/8 with test/fixtures/fake-plugin-scanner.mjs)
Next action: none in this task. Follow-ups queued: planning/queue/35201-UIREVIEW-DAW-E2.md, planning/queue/3520b-DAW-E2b-sandboxed-scanner.md. Report planning/reports/DAW-E2.md.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: abdb043f, daeb6ca8, final cp4 commit (see git log "DAW-E2 cp4")
Model: opus
Agents: claude-opus
Id: DAW-E2

## Goal
Out-of-process VST3 scanning with a persistent cache, and quarantine/blacklisting of crashing or invalid plugins, following `docs/spec/2026-11-05-plugin-host-design.md` (DAW-E1). Scanning never runs at startup, never runs for video-only sessions, and never runs on the audio thread.

## Scope
- A short-lived scanner child process (native, built with the audio service CMake, shipped through extraResources, signed with the app). It takes a plugin path list from main, returns validated results (name, vendor, version, format, I/O bus layouts, instrument or effect flag, unique id), and exits.
- Scan trigger: only from the Plugin Browser "Scan" action or a background worker started from a music workspace. Never at app start, never at video-only startup.
- Timeout per plugin; a scan that crashes, hangs or returns invalid output quarantines that plugin path with a reason. A user can clear quarantine explicitly.
- Persistent cache in per-profile private storage. Protected profiles: cache encrypted with the profile's existing encryption, no plaintext on disk. Corrupt cache is rejected and rebuilt, never crashes the app.
- Plugin Browser list: searchable, shows quarantined and invalid entries with reasons.
- Main validates scanner output (length caps, types) before storing it.

## Acceptance criteria (from the addendum, copied)
- "Plugin scan on background workers/processes, persistent cache, blacklisting/quarantine of crashing or invalid plugins, plugin management and searchable presets, missing-plugin recovery, version/device portability, plugin editors in detachable/native windows, and CPU/memory/latency reporting." (this task: scan, cache, quarantine, management; presets and missing-plugin recovery are DAW-E4)
- "Isolate unsafe scanning and, where feasible, plugin runtime crashes without sacrificing unacceptable audio latency."
- Section 7: "Host representative supported VST3 instruments and effects, restore their state, survive plugin scan failure, handle missing plugins without corrupting a project."

## Tests
- Test-only fixture: a stub "plugin" that crashes on scan, one that hangs past the timeout, one that returns malformed output. Each becomes quarantined with its reason; the app and the scanner pool survive.
- Cache round trip; corrupt cache file rejected and rebuilt, no crash.
- Protected profile: cache is encrypted, no plaintext file written (inspect the temp and profile folders in the test).
- Scanner is started with no key material in its environment or arguments (test asserts this).
- Run: `node --import ./test/ts-hooks.mjs --test test/<file>.test.ts` for the files touched, `npm run typecheck`. Full `npm test` and build once before the last commit of the task only if it is the last task of the stage (it is not; QA task runs them).

## In-app checks
One check, on the isolated test instance: open Plugin Browser, run scan on the test plugin folder, confirm a quarantined stub shows its reason and the app stays responsive. Screenshot. Skip if the UI is behind `musicStudio` and the flag cannot be enabled in the test instance; say so in the report.

## Security notes
Path sanitation by main; no user-supplied command line; the scanner runs with user rights; quarantine and cache contain no protected titles when the profile is locked.

## Depends on
DAW-E1 (3510), DAW-B1 (3220) service build.

## Rules
- Read CLAUDE.md first; docs win on conflicts. Never touch the stable 1.2.0 checkout or real user data; use `MONTAGE_USER_DATA` / `MM_DATA` under `%TEMP%`.
- Track B: add a short "Readiness check" to the report.
- Commit rule: when the task is done, commit your work on develop with a message in the style of git log ("1.6.10 plugins: DAW-E2 ..."), after the relevant tests pass. Never leave finished work uncommitted.

Review hardening (owner 2026-11-06): hosting and scanning run inside the RH-2 boundary from 3519 (scanner too: scanning untrusted binaries is itself sandboxed).
