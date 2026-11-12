# DAW-E3a2-service-integration-effect-inserts: hosted VST3 effects on track inserts

Agent: claude-opus
Result: done

## Journey status
Music Studio "put an effect plug-in on a track, play, survive a plug-in crash, export": newly possible end to end for **Trusted** effects (sandboxed loading is 3530b). No existing journey stage regressed: full `npm test` 3962/3965 pass, 0 fail, 3 skipped; `npm run test:native` 92/94 pass, 0 fail, 2 skipped (opt-in real ASIO / real plugins).

## What and why
| cp | Commit | What |
|---|---|---|
| 1 | ab1002e6 | Design section 14 (protocol 13, supervisor, engine hook, main launch path, offline rule); senior-engineer (sonnet) approve-with-changes, all accepted (listed in the spec). |
| 2a | a1692f46 | Engine plugin insert hook + block adapter (2 x blockFrames), mix/userBypass in HandoffClient; mm-plugin-engine-test. |
| 2b | 0435a869 | Service protocol 13 pluginSlot add/remove/set/status/unlock/kill(test hook), SlotRunner per slot, pinned binary. |
| 3a | cc5119fe | Main relay (slotPlan, PluginSlotRelay, plugins:slot events, re-enable IPC). |
| 3b | 88bb4942 | Renderer: slot runtime store + crash notice, PluginSlotsDialog (insert/bypass/dry-wet/Re-enable/remove), strip chips open it, `music.insertPlugin` command (registry, organisation, command map, snapshot, inventory). Fixed the runner's lint:boundaries failure (Mixer.tsx read window.api). |
| 4 | 103bd4ca | Offline render: PluginInsert lockstep (zero latency, mix vs dry, 2 s deadline), SlotRunner.offline, OfflineRender attach/failure, renderOffline bypassedPlugins + renderPull `preparing`; main failure text + export report lines. |
| 5 | (this commit) | In-app check `npm run harness:inserts` 16/16, test-hooks-only `plugins:slot:testKill`, dialog rendered through a portal (playhead was drawn over it), help page + image, inventory line. |

## Tests (real output)
- `npm test`: tests 3965, pass 3962, fail 0, skipped 3.
- `npm run test:native`: tests 94, pass 92, fail 0, skipped 2. Includes mm-plugin-engine-test offline case: "mix 1.00: left vs 0.50 x reference max diff 1.53e-17", "mix 0.50: ... 0.75 x ... 7.65e-18", "killed host: ok=0 after 2323 ms, reason "plugin failed: a slot 0 (no answer)"", ALL PASSED; pluginSlotService 3/3 (offline render: preparing, wet aligned, bypassed listed + dry).
- Targeted: pluginSlotStore 3/3, pluginRenderReport 2/2, pluginSlotRelay 4/4, audioRender 11/11, registry set (commands/shortcutSnapshot/uiReachability/studioNav/commandOrganisation) all pass.
- `npm run typecheck` clean; `npm run lint:boundaries` ratchet ok; `npm run design:check` OK; `npm run build` OK; `npm run build:native` OK; MAP regenerated.

## In-app check (isolated temp MM_DATA via startFresh)
`npm run harness:inserts` (planning/app/checks/daw-e3a2-inserts.mjs): 16/16 PASS. Stub scanned from `C:\Users\Public\Documents\MM Test VST3 E3`, sandbox refused (known limit 3530b), Scan as Trusted with the confirmed warning -> Found; strip chips -> "Plugins on Audio 1" -> Insert plugin... -> slot `ready` while playing (960 smp = 2 x 480 device buffer), chip names the plugin; test-hook kill -> "Bypassed after a crash" + Re-enable, chip crossed out, notice "MirageStubGain on Audio 1 stopped responding and was bypassed. Re-enable it in the track's plugins." (in the notification centre: the app suppresses toasts while playing); Re-enable -> ready.
Shots: planning/app/shots/daw-e3a2-slot-ready-1366x768.png, daw-e3a2-crash-bypassed-1366x768.png, daw-e3a2-crash-notice-1366x768.png. Help image: docs/help/music/images/plugins-slot-crash.png.

## Decisions (Codex decision)
- Crash notice goes through `pushToastNotification`; while the transport plays the app's existing rule keeps toasts quiet, so the user sees it in the notification centre plus the slot text and crossed-out chip. Not changed (existing notification policy).
- Offline render hosts start asynchronously; `renderPull` answers `{ frames: 0, preparing: true }` (pipe never held by a 15 s host start); main retries every 25 ms, 30 s cap.
- Slots refused/unavailable at render start render dry and are listed like bypassed ones (same as playback).
- PluginSlotsDialog renders through a portal: the shared Dialog has no portal and the mixer's stacking context let the arrangement playhead draw over it.
- `music.insertPlugin` opens the dialog via the strip, so it needs the mixer shown (help says so).

## Deviations from Owns
- native/audio-service/src/OfflineRender.h (cp4 needs the render to attach lockstep inserts and fail on a host failure).
- src/shared/commands.ts, src/shared/commandOrganisation.ts, src/renderer/src/store/musicTrackCommands.ts, src/renderer/src/styles.css, test fixtures (shortcut-snapshot, ui-feature-inventory), test/studioNav.test.ts, docs/spec/2026-11-03-ui-command-map.md: the task's "Registers: Insert plugin... command" requires them.
- src/main/audioRender.ts, src/main/audioPlaybackIpc.ts: export report / failure text (cp4) and the test-hooks kill IPC (cp5).
- package.json: `harness:inserts` script (allowed command form for the in-app check).
- scripts/ui-audit/inventory.ts: its hand-maintained surfaces text lacked the Plugins dialog description that was only in the .md, so `npm run ui:inventory` dropped it; the generator now carries Plugins + "Plugins on <track>" (UI-FEATURE-INVENTORY.md regenerated, fixture unchanged).

## Not done / follow-ups (no queue file: 3530a1 UIREVIEW already queued per task)
- Plugin latency compensation in export (stub reports 0) and live PDC: DAW-E6.
- Sandboxed plugin load (LPAC): 3530b. Instruments + MIDI: 3530c.
- Context-menu entries for the slot (Bypass / Dry-Wet / Re-enable / Remove) are in the dialog, not a right-click menu yet: for the UIREVIEW.
- After a stem render (graph of a subset of tracks) the service retires slots of tracks left out; the relay re-adds them only on the next editor sync that changes something or after a service restart. Worth a check in the UIREVIEW/QA.
- Shared `Dialog` has no portal: other dialogs opened from inside the mixer may show the same playhead overlap.
- Untracked `test/j2kProbe.scratch.test.ts` was present at session start (not mine): left uncommitted.
