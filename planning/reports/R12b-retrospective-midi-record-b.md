# R12b-retrospective-midi-record-b — report
Agent: claude-opus
Result: done

## What / why
Capture MIDI (retrospective record) is now on end to end in Music Studio, on top of the finished engine contract (protocol 40, `RetroMidiFeed`, `captureRetrospectiveMidi`). Before this task the engine could remember input, but nothing in main routed, polled, mapped or disposed it, and there was no command or button.

### cp1 — main host (`src/main/retrospectiveMidiHost.ts`, `src/main/retrospectiveMidiIpc.ts`, wiring in `src/main/index.ts`)
- One `RetroMidiFeed` per running audio service process (identity = service `pid`; a restart drops the stale feed without touching the new process, then re-routes). `service()` is status-only (`midiCaptureSources.service()`), so the host never starts the service: video-only projects (no synced music section) never get one.
- Routes = every selected MIDI input (`selectedMidiInputs()`) -> every armed (MIDI capture host) or selected (named by the window) MIDI/instrument track of main's own synced section. No routes = native history off, poll timer stopped (manager decision: history OFF unless armed/selected).
- Poll every 250 ms while routed (plus on each button state ask). Transport mapping: while playing, `timeline = output + offset` with `offset = transport.samplePosition - outputAt(transport.hostTimeNs)` from a fresh `midiClock` anchor (same raw transport position the take path uses for `projectStartSample`); while stopped the output sample is used and capture places the phrase at the playhead.
- Clear (RAM + native floor) on every pass change (play, stop, locate, loop change, service rebuild) and on a loop wrap (offset jump > max(2048 samples, 50 ms)). A failed clear disposes the feed (fail closed).
- `disposeNow()` empties the RAM rings synchronously, then switches native history off; called first in `beforeLock`, in the `locking` hook (project locks), in `lockProjects`, at quit (next to `resetPlayback`), on window `projectChanged` and on `openProjectFile` (via `resetMidiHostForProjectChange`).
- `midi:retro` IPC (editor only; strict union `state {trackIds}` / `capture {trackIds, atSample}`): replies carry state flags or the one `batch` command; no routes, inputs or packets cross the boundary.

### cp2 — command + button
- `music.captureMidi` registered once in `src/shared/commands.ts` (label "Capture MIDI", scope music, needs unlocked / music studio / project-writable / audio-engine). Ctrl K finds it in Music and Music Video; hidden in Video.
- `src/renderer/src/components/music/RetrospectiveMidiCapture.tsx`: shared `IconButton` after Record in the transport keys; binds the registry command while mounted; asks main for state every 1 s (sends the selected track); disabled with the reason as tooltip (registry reason first, then "Select a MIDI or instrument track", "Choose a MIDI input in Settings", "The audio engine is not ready", "Nothing to capture: play some notes first"). Capture: main polls, runs `captureRetrospectiveMidi` (rolling = 'performed' + now sample; stopped = `{atSample: playhead}`), returns `{op:'batch', label:'Capture MIDI', commands:[putClip]}`; the window applies it through `musicCommand` = ONE undo step. Protected projects: ordinary project data, no temp files.
- Preload: one invoke `audio.midiRetro`.

### cp3 — help, harness, report
- `docs/help/music/retrospective-midi-record.md`: "in development" status removed; real steps, button location, disabled reasons, jump/clear behaviour, screenshot `images/capture-midi.png` (from the harness shot). COVERAGE row added; `npm run help:offline:gen` (132 pages); `npm run docs:map`.
- Harness `planning/app/checks/r12b-retro-midi.mjs` (null engine + `mm-test-midi-input` via `debugInput`).

## Decisions
- **Automation**: NOT exposed. `music.captureMidi` uses category Media (closed by default), the same precedent as `music.recoverMidi`; recording actions (`music.record`) stay held. `docs/automation/exposed-commands.json` unchanged.
- **Repeat capture allowed**: the settled help page says capturing never changes the memory and can be repeated, so I did not add an "already captured" filter (each capture is its own undo step).
- **Notes in the instant of a jump**: a jump is seen at the next poll (≤ 250 ms) and the clear floors the native history at that moment, so notes played between the jump and the poll are dropped rather than placed at a wrong time. Documented in the help page.
- **Touched outside literal Owns** (mechanical consequences of registering one command / keeping the layer rule): `docs/spec/2026-11-03-ui-command-map.md` (one row), `test/fixtures/ui-feature-inventory.json` (`npm run ui:inventory`), `test/fixtures/shortcut-snapshot.json` (one row), `test/studioNav.test.ts` (one id in the working-commands list), `src/renderer/src/store/retrospectiveMidi.ts` (model module for the IPC calls, per docs/ARCHITECTURE-UI.md), `docs/MAP.md` + `src/shared/offlineHelpPages.generated.ts` (regenerated).
- Button glyph "⤓" (arrow into a line): the first try (⤺) read too close to the loop arrow next to it in the shots.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/retrospectiveMidiHost.test.ts`: 10/10 pass (routes follow select/arm; video-only/disabled/no service never calls the service; stopped capture = one "Capture MIDI" batch at the playhead, repeat ok, refusals; rolling capture keeps the performed position; locate/play-stop/loop wrap clear; lock disposes synchronously — `rings.trackCount === 0` before any await; service restart re-routes; registry/Ctrl K/automation closed; `midi:retro` editor-only; IPC strict union).
- `test/retrospectiveMidiHost.test.ts test/retrospectiveMidiWire.test.ts test/retrospectiveMidi.test.ts test/midiCaptureIpc.test.ts`: 30/30 pass (incl. the real-service retro test).
- `test/commands.test.ts test/automation.test.ts test/uiReachability.test.ts` (+ host): 70/70 pass.
- `npm run typecheck`: clean.
- `npm run build`: ok.
- Harness `powershell -File planning/hw.ps1 check planning/app/checks/r12b-retro-midi.mjs`: **9/9 passed** (button present; disabled "Nothing to capture: play some notes first" before notes; enabled after notes played while stopped; no take recorded; Capture placed one new clip (1 → 2), no error; one Undo removed it; history kept so capture is offered again).
- Full `npm test`, first run: tests 5829, pass 5815, **fail 4**, skipped 10 — all caused by this change:
  - `architectureScaffolding` "repository UI layer allowlist is current": the button called `window.api` from a view → moved the calls into the model module `src/renderer/src/store/retrospectiveMidi.ts` (ratchet unchanged).
  - `owners` "the main process wires owners and the lock path": the regex pins the first `beforeLock` lines → `disposeRetroMidiNow()` moved to right after `closeViews()` (still synchronous inside the hook, before the key is forgotten).
  - `shortcutSnapshot`: added the reviewed `music.captureMidi` row (no key, scope music, no menu) to `test/fixtures/shortcut-snapshot.json`.
  - `studioNav` "no DAW command is registered before it works": added `music.captureMidi` to the working-command list (it works end to end; harness proves it).
  - Re-run of the failing files + host test: 36/36 pass; typecheck clean; rebuilt; harness again 9/9.
- Full `npm test`, final run: **tests 5829, pass 5819, fail 0, skipped 10** (exit 0).

## Screenshots (planning/app/shots)
- `r12b-retro-midi-mirage-1366x768.png`, `r12b-retro-midi-light-1366x768.png`, `r12b-retro-midi-hc-1366x768.png` (button ready), `r12b-retro-midi-idle-mirage-1366x768.png` (disabled), `r12b-retro-midi-placed-mirage-1366x768.png` (after capture; the new clip's track is below the visible arrangement rows at this size — placement is proven by the clip count).

## UI self-review (shots vs MainV3 mockup + docs/spec/ux-guidelines.md)
| Item | Result |
|---|---|
| Placement | In the transport key group right after Record (MainV3 has no capture key; grouping with Record = same journey). Same IconButton size/shape as its neighbours in all three themes. |
| Glyph distinct from neighbours | ⤓ vs ⟲ loop / ⌖ punch: distinct (changed from ⤺ after the first shots). |
| Tooltips (UX tooltips) | Ready: "Capture MIDI: turn the notes you just played into a clip"; disabled: one-line reason; no project or protected names. |
| Undo/history | One registry command, one undo step labelled "Capture MIDI" (harness: one Ctrl Z removes it). |
| Empty/error | Disabled with reason instead of an inert button; refusals from main surface in the transport error line. |
| Shared components/tokens | Shared `IconButton` only; no raw controls, no new CSS or colours. |
| Themes | mirage, light, hc at 1366x768 checked: readable, focus/hover from shared ui.css. Other themes/scales not shot (no new styles). |
| No explanation paragraph in UI | Yes: tooltip + help page only. |

## Follow-ups
- none required. Optional polish (not queued): scroll the arrangement to the captured clip after a capture.

## Manager: delete
- none
