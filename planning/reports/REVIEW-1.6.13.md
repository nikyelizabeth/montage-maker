# REVIEW-1.6.13: security-first commit review

Agent: claude-opus
Result: done
Date: 2026-11-17

## Scope
- **Range:** `31b3e9fd5` (end of the REVIEW-1.6.12-full range) .. `f782839b2` (HEAD). In `src/main`, `src/preload`, `src/shared` and `native/`: 49 files, +2622 / -111 lines. I also read the renderer files of the 1.6.13 features. REVIEW-1.6.12-full did not cover those because its range was native/main/shared only.
- **1.6.13 work that landed before `31b3e9fd5`:** retro MIDI cp1+2 native ring (0a229cc0f), low-latency cp1/cp2 (60885030a, 2fad7641c), R14xa record-on-signal native (0c23d428e) and offline-process main (`offlineAudio.ts`). REVIEW-1.6.12-full already reviewed their main/native/shared code. For those I re-checked only the parts that changed since then (MidiRetroRing read fix) and the new wiring (main host, IPC, preload, renderer).
- **Features reviewed:**
  - Capture MIDI a/b: MidiRetroRing.h, retrospectiveMidiHost.ts, retrospectiveMidiIpc.ts, preload `midiRetro`, renderer store
  - Low-latency record mode a/b: `audio:pdc:lowLatency`, parseLowLatency, renderer toggle
  - Record-on-signal + record-safe wiring R14xab: preload `rec.track` params, audioIpc → `setTrack` → `validateRequest` → native recTrack
  - Note repeat engine wiring R14xb: NoteRepeat.h, the SourceHost dispatch hook, Main.cpp `noteRepeatSet`
  - Offline processing R12b3a: renderer and command additions
  - Track presets / track-presets-b and mix templates: main IPC, preload and the encrypted store, the manager security REVIEW that R12b-track-presets asked for
  - Keyboard-shortcut files TL-keymap-files: untrusted JSON import and settings accept
  - History panel TL-history-b, JKL shuttle TL-keymap-ui
  - Plugin manager extras / strip meters (lane B)
  - RtEngine `reclaim` + `setSampleRate` (1.6.12 fixes)
  - Music analysis NF-6 IPC (1.6.16, dark) and transport follower R13 (1.6.15)
- **Cross-cutting checks:** RT/audio-thread safety, additive project format, automation allow-list additions, licensing/brand names.

## Verdict
**No critical or high findings.** QA-1.6.13 may proceed. 2 medium and 5 low findings (see below). Nothing blocks the release. The mediums concern a Labs-only feature and defence-in-depth, with no current plaintext leak.

Because of `Must-not-touch: planning/queue*`, I did not write a queue file. The proposed FIX task text is under "Follow-up" for the manager to place. The manager's `3801z1a+` numbering is for critical/high only; none exist.

## Findings

| # | Sev | Area | Finding | Evidence | Fix |
|---|-----|------|---------|----------|-----|
| M1 | medium | record-safe (Labs) | The record-safe and record-on-signal settings reach the audio service only when a track is armed. If the user turns record-safe on for a track that is already armed, the service is not told and the track keeps recording. The native "turning it on disarms" path is never used. A record-on-signal change on an armed track, or an undo of either change, also waits until the next arm. So the feature does not protect a take that is already armed, and protecting a take is its whole purpose. | `store/recordSafe.ts:14-21` only sends a `musicCommand`. `recTrackArmPayload` (`store/musicRecord.ts:45-56`) adds the settings only when `armed === true`. Native `Main.cpp:5735` disarms when it gets `recordSafe:true`, but nothing sends it. | After `setRecordSafe` / `setRecordOnSignal` (and after their undo/redo), send `rec.track(ordinal, { recordSafe })` for an armed strip. Send `recordOnSignal` only when the service is not recording. Add a test. |
| M2 | medium | track presets / mix templates (main IPC) | `trackPresets:save` and `mixTemplates:save` decide whether a project is protected only from the renderer's `protectedProject` argument (`!== false` counts as protected). The older `plugins:presets:save` also uses main's own signal (`keyring.unlockedIds().length > 0`). The rule is "plaintext of protected content never on disk". With an unencrypted profile, a wrong flag from a renderer bug (or a compromised renderer) would write plugin state from a protected project in the clear to `trackpresets.json`, or store a mix template as unprotected. | `trackPresetStore.ts:207`, `mixerSnapshotTemplateStore.ts:223` vs `pluginScanIpc.ts:297`. Main knows `editorProject?.protectedProject` (`index.ts:701`). | Inject `mainProtected: () => keyring.unlockedIds().length > 0 \|\| editorProject?.protectedProject !== false` and OR it with the renderer flag in both handlers. Extend the trackPresetStore and mixerSnapshotTemplates tests. |
| L1 | low | JKL shuttle | The K-held flag is set whenever `playback.shuttleStop` runs and is cleared only by a physical `k` keyup. If the command runs from Ctrl K, the menu, automation (`playback.shuttleStop` is exposed) or a rebound key, or if the window loses focus while K is down, the flag stays set. From then on J/L frame-step instead of shuttling until K is pressed again. | `PreviewPlayer.tsx:327-343`, `store/shuttle.ts:25-33` | Set the flag only from the keydown path that actually saw K (not in the command's `run`), and clear it on `blur` / `visibilitychange`. |
| L2 | low | record-on-signal wiring (Labs) | With the Labs flag on, every arm sends `recordOnSignal`, even `{enabled:false}`. The service refuses any recordOnSignal field while recording (`Main.cpp:5734`), so with Labs on, arming another track during a take or a loop pass now fails. With Labs off this still works. | `musicRecord.ts:45-56`, Mixer/Arrangement/musicTrackCommands arm paths | Send `recordOnSignal` only when the service is not recording (status `recording`), or only when it differs from what was last sent. |
| L3 | low | music analysis (dark, 1.6.16) | `ensureRestored` caches a resolved promise even when `restore()` returned null because the encrypted app file could not be read without the key. A later detect/correct after unlock would then persist a snapshot that lacks the stored entries, overwriting the saved shared detections and corrections. The handlers are registered without a flag, but nothing calls them before unlock today. | `library/musicAnalysis.ts:46-49`, `storage.ts:55-59` | Cache only a non-null restore, or reset `restored` on lock (`keyring.onLock`). |
| L4 | low | track presets store | When encryption is turned on and the plaintext `trackpresets.json` cannot be parsed (damaged), `convertTrackPresets` returns early. The plaintext file stays in the clear until the next save seals it aside. `mixerSnapshotTemplateStore` has the same pattern. | `trackPresetStore.ts:65-67` | Seal a damaged plaintext source aside (as the merge-failure branch does) when `toEncrypted`. |
| L5 | low | docs/comment | The preload `midiRetro` comment lists a `'captured'` action that the strict validator does not accept. Only `state` and `capture` exist. | `preload/index.ts` midiRetro, `retrospectiveMidiIpc.ts:17-19` | Fix the comment. |

## Checked and clean
- **Capture MIDI.** `midi:retro` is an editor-only, strict union: ids match `^[A-Za-z0-9_-]{1,64}$`, at most 8 track ids, `atSample` is a safe integer ≥ 0, extra keys are refused. Routes, tempo and clock stay in main, and the reply is one project command (one undo step). The host never starts the service (`service()` is status only), so video-only projects are safe. History lives in RAM only. `disposeNow()` clears it synchronously on lock (both lock hooks), on project change (`onProjectChanged` and `resetMidiHostForProjectChange`) and on quit. A disposal during `setRoutes` is caught by the generation check. `music.captureMidi` is closed to automation.
- **MidiRetroRing read fix** (`s1 == 2*pos+1` → stop). A writer that wins the CAS always publishes `2*pos+2`, and losing writers never take the slot, so the reader cannot stall forever. The producer stays wait-free.
- **Note repeat (R14xb).** Cell is a seqlock with one writer (control thread) and a wait-free reader that makes one attempt per span and keeps the old settings on a torn read. The repeater has fixed storage (16 held notes; overflow passes through and is counted), and `flush` is bounded (guard 65536, step ≥ 2 samples). No allocation, locks or I/O. `noteRepeatSet` checks every field in native, and the pack bits fit (bpm×1000 ≤ 999000 < 2^20). A rebind or panic clears held runs without emitting events. Main does not yet send the request (no TS sender), so the feature is engine wiring only and dark.
- **RtEngine.** The `reclaim` per-graph applied → current → fading order matches the fix for H1 in REVIEW-1.6.12. `setSampleRate` refuses values outside 8 k..768 k (fix for L8).
- **`audio:rec:track` / R14xab preload params.** `recordSafe` / `recordOnSignal` go through `validateRequest` (`recordOnSignalProblem`: threshold −96..0 dB, pre-roll 0..480000). Unknown shapes are refused, not coerced. Native repeats the checks, and an arm refused for record-safe applies nothing.
- **`audio:pdc:lowLatency`.** `parseLowLatency` checks a boolean plus capped, valid ids and never starts a session. `music.lowLatencyRecord` is not exposed to automation.
- **Track presets / mix templates store.** Store files have fixed names, and symlinks or non-regular files are refused. There is a size cap before any read. While encryption is on the store is sealed, and a plaintext copy is removed after the sealed one is written (copy over delete). A damaged store is kept aside. Locked: refused. Decoy: nothing read or written. Saves run one at a time. Shared rules re-validate presets. Encryption on/off converts both stores (fix for M2 in REVIEW-1.6.12). Apart from M2 and L4 above, this is clean.
- **Keymap files.** The 64 KB cap, strict root keys, refusal of `__proto__`, `prototype` and `constructor` (Object.keys sees the own `__proto__` key that JSON.parse creates), refusal of path/URL root fields, a 200-character string cap, a conflict preview before apply, and one-step undo. `acceptSettingsKeymap` applies the same schema to profile settings, and the persisted shape (`version/activePresetId/overlay`) passes it, so existing maps are kept. Preset names are neutral.
- **History panel / offline processing (renderer).** These are UI and command registration only. The History panel closes on load or lock (tests H5-H10). Offline renders write through the existing plain/MMENC2 destination (`offlineAudio.ts`, reviewed in 1.6.12).
- **Music analysis IPC (dark).** Ids are capped at 200 characters and corrections go through `validateCorrection`. Protected items stay in private memory maps that are cleared on lock and never persisted. The app file `musicanalysis` is listed in APP_FILES, so encryption on/off converts it.
- **pickerPage footer.** `footer(version)` adds no user input. The CSP is unchanged.
- **Project format.** Additive only: optional `recordSafe` / `recordOnSignal` track fields and optional analysis fields. No migration.
- **Automation allow-list.** Since 1.6.12 it adds `music.clipOfflineAdd`, `music.clipOfflineApply` (undoable edits, no path input) and `playback.shuttleBack/Stop/Forward` (video transport). All are acceptable. Note L1 for `shuttleStop`. Recording commands (`music.captureMidi`, `music.lowLatencyRecord`) stay closed.
- **Licensing/brands.** No new dependencies. No brand names in the new help pages, UI strings, preset names or the shortcut-dialog files. "Premiere" appears only in a code comment (`commands.ts:390`). "Resolve" in `timecode-sync.md` is the generic Jump/Varispeed setting name.

## Tests
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- Targeted run of 13 files: `node --import ./test/ts-hooks.mjs --test test/retrospectiveMidi.test.ts test/retrospectiveMidiHost.test.ts test/retrospectiveMidiWire.test.ts test/trackPresets.test.ts test/trackPresetStore.test.ts test/mixerSnapshotTemplates.test.ts test/recordOnSignalWiring.test.ts test/shuttle.test.ts test/shortcuts.test.ts test/historyPanel.test.ts test/musicAnalysisStore.test.ts test/musicAnalysisFinder.test.ts test/lowLatencyRecord.test.ts` → `tests 105, pass 105, fail 0` (this includes real-service runs of lowLatencyRecord and retrospectiveMidiWire).
- Full `npm test` (once, before the commit): `tests 5869, pass 5859, fail 0, cancelled 0, skipped 10`.

## Follow-up (for the manager to place; Must-not-touch planning/queue*)
Proposed ONE combined task `3801z2-FIX-REVIEW-1.6.13-ml`. Status: ready, Model: opus, Lane: A, Size: small, Patent: none known.
1. **M1.** Record-safe / record-on-signal changes on an armed strip reach the service (including after undo/redo), with record-on-signal not sent while recording. Done when: recordOnSignalWiring tests cover "safe on while armed → service disarms".
2. **M2.** `trackPresets:save` / `mixTemplates:save` use main's protection signal OR the renderer flag. Done when: the tests "renderer says false, keyring has an unlocked project → refused / stored protected" pass.
3. **L1 + L2.** The shuttle K-held flag is set only from keydown and cleared on blur. Arming does not send `recordOnSignal` during a take. Done when: tests for shuttle and recordOnSignalWiring pass.
4. **L3 + L4 + L5.** Music-analysis restore cache, sealing a damaged plaintext store aside on encrypt (presets + templates), and the preload comment. Done when: the targeted tests pass.

Owns: `src/renderer/src/store/{recordSafe,musicRecord,shuttle}.ts`, `src/renderer/src/components/PreviewPlayer.tsx`, `src/main/{trackPresetStore,mixerSnapshotTemplateStore}.ts`, `src/main/index.ts` (deps only), `src/main/library/musicAnalysis.ts`, `src/preload/index.ts` (comment), and the matching tests.

## Decisions
- I treat R12b-track-presets, R12b-offline-processing and R12b-low-latency-record-mode as done, as the manager note says.
- The mediums do not block QA: one is a Labs-flagged feature, and the other is defence-in-depth with no current leak (the honest renderer sends the correct flag).
