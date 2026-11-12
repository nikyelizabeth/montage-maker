# DAW-E6-3 report (latency / CPU diagnostics display, user-visible half of DAW-E6)
Agent: claude-opus
Result: done
Release: 1.6.11 · Lane A · 2026-11-12

## Journey status
Music Studio mixing: no regression. Songs without plugin slots look and behave exactly as before (no new row, no polling). In songs with hosted plugins the mixer now shows each track's plugin latency and CPU share, the master shows the PDC total, the Plugins dialog shows per-slot latency (ms + samples) and load, and a re-plan during a take warns once per take. Video-only projects never reach any of this (the poller lives in the music playback session).

## What and why
| cp | What | Commit |
|---|---|---|
| 1 | `src/main/audioPdc.ts` `PdcPoller`: `getPdc` only when the service speaks protocol >= 17; after each music sync, each `pluginSlot` event and a service restart; every 500 ms (2 Hz) only while the Mix view is open (`audio:pdc:watch`, editor-only by default, never creates the session or starts the service). Unchanged reports are not re-broadcast. `pdcChanged` passes straight through with `duringRecording` and is now never coalesced in `audioService.ts` (beside `clipAck`/`pluginSlot`). `audio:pdc` carries graph track ids + sample counts only. Relay slot notices carry `metrics` (cpu, peakCpu, memoryMb, underruns, hostLate; numbers only). `src/shared/music/pdcDisplay.ts`: renderer-side validator + formatters. Preload: `audio.playback.watchPdc/onPdc`. | 23f529c1 |
| 2+3 | Mixer: `StripPerfLine` (`.mx-perf`, one fixed-height row on every card, only in songs with plugin slots so faders still line up and other mixes are unchanged): latency in ms (samples + all figures in the tooltip), CPU %; overload (> 0.9 of the block) = shared `Badge tone="warn"` with "!" text. Master: "PDC <ms>" (warn badge when `limited`). Explanation behind the `InfoTip` "?" in Master options. Plugins dialog: slot latency "ms · smp", load line CPU / peak / MB / underruns (late blocks in the tooltip). `store/pdc.ts`: validated notices, Mix view mounted = watch; `noteTakeStarted()` (from `startRecording`) + `applyPdcNotice` = toast "Plugin latency changed while recording; timing of this take may be off" once per take. | bae93bb1 |
| 4 | In-app check `planning/app/checks/daw-e6-latency.mjs` (`npm run harness:pdc`), narrow/docked fit fixes found by it (CPU figure + "PDC" word hidden in narrow/docked cards, `justify-content: safe center`, blank strips for tracks without plugins, "<1 %"), "?" moved into Master options. | (this commit) |
| 5 | Help (docs/help/music/plugins.md "Latency and CPU in the mixer" + 2 images), UI-FEATURE-INVENTORY hand-maintained row, this report, CODEX-REPORT/LOG. | (this commit) |

Touched modules: src/main (audioPdc.ts new, audioPlaybackIpc.ts, audioService.ts, audioPluginSlots.ts), src/preload/index.ts, src/shared/music/pdcDisplay.ts (new), src/renderer (components/music/Mixer.tsx, PluginSlotsDialog.tsx, store/pdc.ts new, store/plugins.ts, store/musicRecord.ts, styles.css), test (audioPdc.test.ts, pdcDisplay.test.tsx new; pluginSlotRelay, windows extended), planning/app/checks/daw-e6-latency.mjs, package.json (harness:pdc), docs/help/music/plugins.md + images, docs/MAP.md.

## Tests (real output)
- `node --test test/audioPdc.test.ts test/pluginSlotRelay.test.ts test/windows.test.ts`: tests 36, pass 36, fail 0 (cp1).
- `node --test test/pdcDisplay.test.tsx test/audioPdc.test.ts`: tests 14, pass 14, fail 0 (after the fit fixes).
- `node --test test/pluginSlotActions.test.ts test/pluginSlotStore.test.ts test/documentRecordingLifetime.test.ts test/pluginSlotPanels.test.tsx test/audioPdc.test.ts`: tests 30, pass 30, fail 0.
- `npm run typecheck`: clean at every commit. `npm run docs:map` regenerated.
- `npm run build`: ok.
- Full `npm test` (after the last code change): tests 4086, pass 4083, fail 0, skipped 3.
- In-app `npm run harness:pdc` (isolated temp MM_DATA, MirageStubLatency sandboxed, 1366x768): **20/20 passed**: slot latency "30.7 ms · 1472 smp" (512 plugin + 2 x 480 handoff), load line "CPU 0 % peak 0 % 0 MB 0 underruns" (first counters), strip "30.7 ms <1 %", tooltip "Plugin latency 30.7 ms (1472 smp). Plugin CPU <1 % of the audio block (peak <1 %). Memory 4 MB. Underruns 0. Late blocks 0.", master "PDC 30.7 ms" (total 1472), tracks without plugins blank, rows fit (scrollWidth 43 = clientWidth 43), strip row and master row at the same y (554, height 16), Mix page shows latency + CPU, Master options holds the "?".
- Shots: planning/app/shots/daw-e6-mixer-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e6-mix-page-mirage-1366x768.png, daw-e6-master-menu-mirage-1366x768.png, daw-e6-slot-details-1366x768.png. Read: mirage, light, hc, Mix page, master menu, slot details: text readable in each, no clipping after the fix.
- Long-session soak: manual (not run; needs a real session with real plugins).

## Fidelity self-check (MixerV2.png vs daw-e6-mix-page / daw-e6-mixer-* shots)
| element | board | app | status |
|---|---|---|---|
| per-strip latency figure | not on the board (ADDENDUM-MIXER-UX asks for it) | small muted mono line above the output label, ms; samples in tooltip | added (in scope) |
| per-strip CPU | not on the board (board has app-wide "CPU 14%" in the status bar) | after the latency on wide strips; tooltip on narrow/docked | added (in scope) |
| master PDC total | not on the board | "PDC 30.7 ms" in the same row as the strips | added (in scope) |
| overload warning | n/a | shared warn Badge "! 95 %" | added (jsdom test; not reachable with the stubs live) |
| "?" explanation | n/a | InfoTip in Master options (⋯) | added (help-text rule) |
| row alignment | dB / M S R / output aligned across cards | latency row same y on strips + master (harness) | fixed |
| GR / width / phase meters, VCAs, snapshot A/B, loudness | on the board | not present | MISSING: out of scope (other mixer tasks) |
Manager sign-off: pending (3560c1-UIREVIEW-DAW-E6-3 queued).

## Codex decisions
- The row appears only in songs that have plugin slots (other mixes and existing qa:ui baselines unchanged); inside such songs every card (empty ones too) gets the row so bottom rows stay aligned.
- Track CPU = sum of its slots' CPU shares (each slot is its own host process); underruns = largest slot count (they are device-wide), memory and late blocks summed.
- Tracks the engine reports at 0 samples and with no slot load stay blank (not "0.0 ms").
- Narrow and docked strips show latency only; CPU goes to the tooltip unless overloaded (badge stays). The master drops the word "PDC" there.
- The recording warning counts takes started from the recorder (`startRecording`); a re-plan during a take started elsewhere warns once until the next recorder take.
- `audio:pdc:watch` keeps the wanted state when no session exists yet; the poller created with the next session applies it (never starts the service).
- Poll period 500 ms, at most one request in flight (+ one queued), so the 2 Hz cap holds even with pokes.

## Deviations
- `src/preload/index.ts` (two bridge entries) and `package.json` (`harness:pdc`) are outside the task's Owns line; both are needed for the new IPC and the allowed harness command form. No other change there.
- cp2 and cp3 landed in one commit (bae93bb1).

## Follow-ups
- 3560c1-UIREVIEW-DAW-E6-3 (already queued).
- 3565 DAW-E6c performance panel + dropout log reuse `store/pdc.ts` and the slot `metrics`.
- Manual long-session soak with real plugins (owner-attended, MM_REAL_PLUGIN_TESTS=1).
