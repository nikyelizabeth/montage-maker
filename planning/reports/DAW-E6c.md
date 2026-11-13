# DAW-E6c — Performance panel and dropout diagnostics (EP-4)
Agent: claude-opus
Result: done
Journey status: Music Studio mixing with plug-ins: no regression (npm test 0 fail, test:native 0 fail, test:rt ALL PASSED, multicore bit-exact parity unchanged). New: Tools > Performance… shows where the engine spends time and why a dropout happened.

## What and why
Touched modules: native/audio-service (RtEngine.h engine + Controller, Main.cpp service), src/shared (audioProtocol.ts, music/perfDiagnostics.ts, commands/menu/organisation), src/main (audioPerf.ts, audioPlaybackIpc.ts), src/preload, src/renderer (store/perf.ts, store/plugins.ts, components/music/PerformancePanel.tsx, App.tsx, styles.css), test/, docs/help, docs/spec command map.

- cp1 native timing: `Engine::PerfScope` around every node render (serial `mixGraph` loop, parallel `mcNode`, the master chain). Off by default = one relaxed atomic load per node, no clock read. On = relaxed atomics only: ns per track/bus slot and master, worst single render per node (fraction of its block), ns per participant (audio thread / graph workers). `perfRead()` returns deltas (control thread). Service request `getPerf` (protocol 18) switches timing on and answers per graph track id (load, peak), master, cores (audio thread whole callback + each worker's node time), buffer/rate, device xruns, callback overruns, missing frames, transport position; the event loop switches timing off 3 s after the last call. Ids and numbers only.
- Overhead measured (rt_test `testPerfTiming`, 64 tracks + inserts + master, 1 s of audio, best of 5): single thread busy 94.52 ms off / 94.93 ms on = **+0.43 %**; 3 workers 30.97 / 31.83 ms = **+2.75 %**. Off: zero node/participant time counted (asserted). Output bit-identical with timing on, no allocation on the audio thread or a worker (asserted).
- cp2 panel: main `PerfPoller` asks getPerf at 2 Hz only while the panel is mounted (`audio:perf:watch`, editor-only, never creates the session or starts the service); `audio:perf` notices validated again in the renderer. Tools > Performance… (`music.performance`, Ctrl K, Music / Music Video only) shows buffer (samples + ms), rate, engine load (! above 70 %), device xruns + late blocks, a bar per core, the table of tracks / buses / master / hosted plugins (plugin CPU from the slot counters, latency from PDC = owner ADDENDUM-MIXER-UX per-strip latency in this panel) sortable by Average / Peak / Latency / Name, and the dropout log.
- cp3 dropout log: `classifyDropout` compares consecutive reports; new xruns or overruns make an entry (time, transport position, count) attributed in this order: plugin late (a slot's hostLate rose) > disk (missing frames rose) > node over budget (a node's worst block >= 50 %; the master too) > buffer too small (engine >= 70 % or buffer <= 128) > system; suggestions: isolation mode, freeze track, raise buffer to the next size, disk, close apps / power plan. A counter that went backwards (service restart) is not a dropout. Log newest first, max 200, Clear.
- cp4 help: docs/help/music/performance.md (+2 images), links from docs/help/README.md and plugins.md; UI-FEATURE-INVENTORY row; command map row.

## Commits
- a0a9199d cp1 + cp3 classifier
- 6a1ae209 cp2 panel
- (this commit) cp4 harness, help, report

## Tests (real output)
- `npm run test:rt`: ALL PASSED (incl. new `perf timing` block: overhead lines quoted above)
- test/native/perfService.test.ts (real service, null clock): 1/1 pass — first call timing:false, then per-track load for a, b, c, cores = 1 + workers, window 200-2000 ms, no slashes in the reply, timing off again after 3.6 s
- test/perfDiagnostics.test.ts 10/10 (validator, rows/sort, every culprit with synthetic overload fixtures, no-timing guard, log bounds); test/audioPerf.test.ts 4/4; test/perfPanel.test.tsx 3/3 (jsdom)
- protocol/native TS: audioProtocolV2, asioDevices, pluginSlotProtocol, pluginStateProtocol, audioServiceV2: 54/54
- `npm test` (full, last commit): tests 4105, pass 4102, fail 0, cancelled 0, skipped 3 (first run had 1 failure: `the command map document lists every command id` — fixed by adding the row to docs/spec/2026-11-03-ui-command-map.md; commands.test.ts 22/22 after)
- `npm run test:native`: tests 103, pass 101, fail 0, skipped 2 (perfService added to the list after this run; it passed alone)
- `npm run typecheck` ok; `npm run build` ok; `npm run build:native` ok; `npm run docs:map` regenerated; `lint:boundaries` no new violations

## In-app check
`npm run harness:perf` (planning/app/checks/daw-e6c-performance.mjs): **19/19 passed** — busy stub hosted on Audio 1 while playing; summary "Buffer 480 samples (10.0 ms) Rate 48.0 kHz Engine <1 % Dropouts 0 device · 0 late blocks"; 9 core rows (audio thread + 8 workers); plugin row "MirageStubBusy on Audio 1 Plugin 10 % 10 % 20.0 ms" first by cost; master row; Sort by Name A-Z; table 563/563 px (no scroll, 0 clipped figures); dialog inside 1366x768; axe: 0 serious/critical in the dialog.
Shots: planning/app/shots/daw-e6c-performance-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png.

## Self-check against the images
No concept board exists for this panel (reviewed against ux-guidelines + sibling Plugins dialog). Read mirage, light and hc shots:
| element | reference | app | status |
| --- | --- | --- | --- |
| "i" explanation | owner rule: explanations behind "?"/"i" only | first build: tip opened by itself (initial dialog focus landed on it) | fixed: tip moved beside Sort by; tablist gets focus; re-shot, closed |
| figures units | ms + samples, % of block | "20.0 ms" (samples in tooltip), "10 %", "<1 %" | ok |
| themes | all 7 readable | light / hc readable, borders visible | ok |
| core bars at <1 % | — | bars nearly empty (true value) | ok (by design) |

## Codex decisions
- Dropouts are logged only while the panel is open: timing must cost nothing when closed (task text); the always-on device xrun count stays in Audio setup "dropouts per minute". Documented in help.
- Plugin CPU is the slot's own host time (separate process), shown on its own row, not added to the track's engine figure.
- `disk` culprit = engine missing frames (clip audio not there in time); sampler page misses are not aggregated by the service yet (follow-up candidate, not needed for the task's acceptance).

## Follow-ups
- planning/queue/35651-UIREVIEW-DAW-E6c.md (independent UI review, owner rule).
- Manager: delete — none.
