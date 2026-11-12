# DAW-E2: VST3 scan, cache and quarantine

Agent: claude-opus
Result: done (scan, cache, quarantine, management and Plugin Browser shipped dark behind `musicStudio`). The RH-2 sandboxed scanner launch is not done: follow-up `planning/queue/3520b-DAW-E2b-sandboxed-scanner.md`.
Commits: abdb043f (cp1-2), daeb6ca8 (cp3), final commit "1.6.10 plugins: DAW-E2 cp4 ..." (IPC, Plugin Browser, help, notices, report)

## Journey status
Music journey: a new stage is now possible ("see which VST3 plugins I have, and which ones are broken"). It ships behind the `musicStudio` flag. Hosting a plugin on a track is still not possible (DAW-E3). No passing journey stage regressed: the full suite passed, and video-only startup is unchanged because nothing runs until Tools › Plugins… › Scan.

## What and why (touched modules)
- **core** `src/shared/plugins/scan.ts` (new, pure). This is the contract for the untrusted scanner output and for the cache document:
  - strict schema with caps: output 256 KiB, 64 plugins per file, text 256 characters, 32 layouts, 64 channels;
  - control and bidi characters are refused; unknown keys and duplicate ids are refused;
  - the whole cache document is validated (corrupt → rebuilt);
  - needsScan / applyScanOutcome / clearQuarantine / pruneMissing / user folders / Plugin Browser rows.
- **services** `src/main/pluginScanner.ts` (new, no Electron import):
  - one child per plugin file, with a 30 s timeout, the output cap, and at most 2 children at once;
  - the environment is an allow-list and PATH is rebuilt from System32 only, so no MM_/MONTAGE_/key material reaches the child;
  - crash, timeout, invalid output or no plugins → quarantine with a reason; a missing scanner binary is an error, never a quarantine;
  - folder validation: local drive only, no drive root, no deny roots;
  - listing does not follow links or junctions; bundles are stamped by their inner binary;
  - per-profile `plugincache.json` / `.enc`: atomic, encrypted while the profile has encryption on, plaintext removed, locked → nothing read.
- **services** `src/main/pluginScanIpc.ts` (new) plus wiring in `src/main/index.ts`:
  - channels `plugins:list|scan|cancelScan|clearQuarantine|addFolder|removeFolder` go through the guarded `handle` (refused while locked) and are editor-only (test);
  - refused unless the `musicStudio` flag or test hooks are on; a decoy session gets an empty list;
  - folders come only from a main-process dialog;
  - lock: `cancelPluginScan()` runs in `beforeLock` after `closeViews()`;
  - `storage.ts`: 'plugincache' is registered as an AppFile, so encrypting or decrypting all data converts it and removing app data deletes it.
- **audio** `native/audio-service/src/PluginScanner.cpp` → `mm-plugin-scanner.exe`:
  - a separate JUCE console program using only the headless VST3 format, not linked into the service;
  - it sends its answer over the inherited stdout handle, while the plugin's own stdout/stderr go to NUL;
  - DLLs are never loaded from the current directory, and no error dialogs are shown;
  - it accepts only an absolute `.vst3` path;
  - it is shipped through extraResources and has an SBOM entry.
  - `test/scan_stub.cpp` provides crash and hang stub plugins for tests (never shipped).
- **bridge** `src/preload/index.ts` `api.plugins`. **ui** `components/music/PluginBrowser.tsx`:
  - built from shared components and the existing `mu-audio*` classes (no new CSS);
  - IPC goes through `store/plugins.ts`, following the view-layer rule;
  - command `music.pluginBrowser` "Plugins…": Tools menu, advanced tier, Ctrl K, Music/Music Video only.
- Docs:
  - `docs/help/music/plugins.md` rewritten so it is truthful: listing ships, hosting does not, and the scanner is not yet sandboxed;
  - command map;
  - `native/audio-service/README.md`;
  - `src/shared/notices.ts` now has the Steinberg VST 3 SDK MIT notice and the trademark line, because the scanner links the SDK. `test/notices.test.ts` used to assert that no VST notice exists ("no VST3 code ships yet"); it now asserts that the notice is present.

## Acceptance (task) → evidence
| Requirement | Evidence |
|---|---|
| Scanner child process, built with the service CMake, shipped via extraResources | CMake target `mm_plugin_scanner`, package.json extraResources, `npm run build:native` OK |
| Never at startup / video-only / audio thread | nothing calls scan except `plugins:scan` (Scan button); in-app check "nothing is listed before Scan" PASS; separate process from the audio service |
| Timeout; crash/hang/invalid → quarantine with reason; user can clear | pluginScanRunner 8/8, pluginScanNative 3/3, harness 9/9 |
| Persistent per-profile cache; protected profile encrypted, no plaintext; corrupt rebuilt | pluginScanRunner "cache round trip…corrupt cache rebuilt" + "protected profile: …no plaintext written (private TEMP folder empty, profile folder only `plugincache.enc`, no plugin name bytes), locked profile reads nothing, other key → rebuilt" |
| Browser list searchable with quarantined/invalid entries and reasons | pluginScan rows test; harness "search filters", reasons shown |
| Main validates scanner output | pluginScan "malformed scanner output is refused" (20 hostile cases) |
| Scanner gets no key material in env/args | pluginScanRunner "the scanner child gets no key material and no Mirage variables" (random 32-byte key in parent env, MM_/MONTAGE_ vars, planted PATH entry, argv = exactly the plugin path) |
| Within RH-2 boundary (review hardening) | **not done**: follow-up 3520b (needs staging copy + LPAC design + senior review) |

## Tests (actual output)
- `test/pluginScan.test.ts` 6/6 pass; `test/pluginScanRunner.test.ts` 8/8 pass; `test/native/pluginScanNative.test.ts` 3/3 pass:
  - crash → `exit code 0xC0000005`, hang → `no answer within 4 s`, text file → no plugins;
  - the real MeldaProduction MUtility 15.01 and IK TONEX 1.9.3 scan as valid descriptions.
- `test/windows.test.ts` with the plugin channels editor-only, plus commands 21/21, the menu/command/registry set 98 (after the command-map row), notices 2/2, sbom 2/2, owners and architectureScaffolding pass.
- Full suite, run with `--test-reporter=dot` because the spec output was truncated: exit 0, no failed tests.
  - First full run: 1 failure. `owners.test.ts` pins the order of the first lock steps, so `cancelPluginScan()` moved after `closeViews()`.
  - Before that: `architectureScaffolding` flagged direct `window.api` in the view; it moved to `store/plugins.ts`.
  - An earlier version of the protected-cache test swept the shared %TEMP% and hit another process's locked file (EBUSY). It now uses a private TEMP folder that must stay empty.
- `npm run typecheck` clean; `npm run build` OK; `npm run build:native` OK; `npm run docs:map` regenerated.
- Not run: the full `npm run test:native`. Only the new native test and the build were run; the scanner is a separate target, and the service sources are unchanged.

## In-app check
`npm run harness:plugins` (planning/app/checks/daw-e2-plugins.mjs) ran on an isolated profile with `MM_FLAG_MUSIC_STUDIO=1`, and `MM_TEST_PLUGIN_FOLDERS` (test hooks only) pointing the scan at a temp folder. Result: 9/9 PASS.
- Tools › Plugins… opens.
- Nothing is listed before Scan.
- The app stays responsive during the scan (timer 272 ms) and after it.
- The crash stub shows Quarantined with "The scanner crashed while reading this plugin. (exit code 0xC0000005)".
- The non-plugin file shows "No plugin was found in this file."
- MUtility shows Ready.
- Search filters the list.

Screenshot: planning/app/shots/daw-e2-plugins-1280x800.png, copied to docs/help/music/images/plugins-quarantine.png. Both were read. After the first shot I fixed the clipped search placeholder and changed the quarantined vendor from "Unknown" to "—".

## UI self-check
There is no concept board for a Plugin Browser (planning/designs/concept has none), so there is no board-versus-app table. Instead, a reviewer task 35201-UIREVIEW-DAW-E2 reviews it against the UX guidelines in every theme (all-themes gate). Only the Mirage theme was shot here.

## Readiness check (Track B)
- Ready: scanning, cache, quarantine and listing, behind the flag.
- Not ready: hosting (DAW-E3), presets/missing-plugin recovery (DAW-E4), sandboxed scanning (3520b).
- Risks deferred:
  - The scanner runs with the user's token, but gets no keys or project paths; this is documented in the help page.
  - The JUCE "fast" path (moduleinfo.json) reports 0/0 channels for some bundles (TONEX), so layouts are empty for those until hosting asks the plugin.
  - User-folder "local fixed drive" is checked only lexically (no UNC/device); a removable drive letter is accepted.

## Codex decisions
- Dialog, not the disabled `pluginBrowser` workspace window kind (it stays disabled until hosting).
- Unsandboxed scanner first, with crash isolation, a minimal env and no keys; the sandbox follows in 3520b. Reason: LPAC cannot read plugins in user folders without a staging-copy design that needs a senior-engineer review. Scanning is user-initiated, behind the flag, and loads nothing into the app or the service.
- Cache stored as an AppFile (same encryption lifecycle as the other per-profile files) instead of a new encrypted store.
- Quarantine clear = drop the entry, so the next scan re-reads the file and re-quarantines it if it still fails.

## Follow-ups
- planning/queue/35201-UIREVIEW-DAW-E2.md (UI review, all themes)
- planning/queue/3520b-DAW-E2b-sandboxed-scanner.md (RH-2 sandboxed launch, staging copy, stale containers; depends on 3519b)

## Deviations
- The task said the scanner is "signed with the app": the scanner is packaged with the app's extraResources, so it gets whatever signing the release script applies to the other bundled exes. Signing itself was not verified here (no release run).
- Manager: delete — none.
