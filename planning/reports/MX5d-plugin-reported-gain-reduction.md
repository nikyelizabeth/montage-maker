# MX5d-plugin-reported-gain-reduction
Agent: claude
Result: done

## What and why
A mixer strip's gain-reduction (GR) meter now also shows the reduction a hosted VST3 effect reports, next to MX5a's built-in value. Runtime status only: no project-format change (src/shared/music/model.ts untouched), GR is never saved.

## How (touched modules)
- `native/audio-service/src/PluginHandoff.h` — shared-memory `Header` gets `gainReduction` (u32, 0 = none, else centi-dB magnitude + 1) plus `encodeGr` / `decodeGr`. It sits in the former header padding: `sizeof(Header)` is 80, still <= 128, region offsets unchanged, zero-initialised so an older host reads as "none".
- `native/audio-service/src/PluginHost.cpp` (the host process) — finds the plugin's GR parameter at load: category `compressorLimiterGainReductionMeter`, or a not-automatable (read-only) parameter named "Gain Reduction" / "GR". VST3 has no standard GR flag and JUCE's VST3 host does not expose the category, so the name rule is what real VST3 plugins hit; a plugin that matches neither reports "none" (never a fake 0). The value is read on the host's message thread (`serveUnit`, with the latency refresh) from the parameter's text ("-6.0 dB"), never on the audio thread.
- `native/audio-service/src/PluginHostSupervisor.h` — `HostProcess::grCenti()`, `SlotRunner::grDb()` (nullopt = none or not running, 0 = bypassed (user or forced), else -dB), copied on the runner thread like latency / CPU.
- `native/audio-service/src/Main.cpp` — `PluginSlots::gainReduction(track)` and an optional `pgr` array (by plugin slot, null = none) in the `meters` event track entries.
- `src/shared/audioProtocol.ts` `sanitizePluginGr` (<= 0 dB or null only, whole array refused on a positive / non-finite / non-number value, all-null = absent); `src/shared/trackMeters.ts` `pgr` + `nextStripLevel`; `src/renderer/src/store/trackMeters.ts` `stripGrOf` takes the deepest of built-in and plugin values. `Strip.tsx` / `Mixer.tsx` needed no change: the MX5a meter is the single component with two sources.
- Test-only stub `native/audio-service/test/host_stub_gr.cpp` (target `mm_host_stub_gr`, never shipped): pass-through, reports -6 dB through a read-only "Gain Reduction" parameter.

## Audio-thread note
No change to the audio thread or the handoff protocol: the value is a relaxed atomic written by the host's message thread and read by the service's supervisor/control thread. Nothing waits on IPC, disk or locks.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/audioProtocolGr.test.ts`: 5 tests, pass 5, fail 0 (incl. refused positive value, null = none, deepest-of-both).
- `npm run typecheck`: no errors.
- `npm run build:native`: built, all targets.
- `node ... --test test/native/pluginHostNative.test.ts`: pass 1. Printed "plugin-reported gain reduction (MX5d)", "reported -6.00 dB", ALL PASSED (stub -6 dB -> -6.00; gain stub without a GR parameter -> none; bypassed insert -> 0).
- Full `npm test` (TAP): tests 6160, pass 6150, fail 0, skipped 10. (A first plain run exited 1 but its failure lines were in the truncated output; the rerun to a file was fully green, so I cannot name that first failure.)
- `npm run test:native`: tests 128, pass 125, fail 1, skipped 2. The one failure, `clapHostNative` "CLAP unit in the real plugin host", failed at `clap_host_test.cpp:399` "moved; size held (plugin cannot resize)" (rect 336x239 expected 336x216). Rerun alone: pass 1, fail 0 (shows 336x239). Editor-window geometry timing under load in the CLAP editor path, which this change does not touch; not verified against a clean baseline. Not quarantined. QA should watch it (docs/FLAKY.md is a QA-task duty).
- `npm run build`: ok.

## In-app check
`planning/hw.ps1 check planning/app/checks/mx5d-plugin-gr-meter.mjs` -> ALL PASSED: before the insert the strip shows the em dash; GR stub scanned and offered as an insert; while playing, `data-gr` = "-6.00". Shot (1280x800): `planning/app/shots/mx5d-plugin-gr-meter-1280x800.png` (Audio 1 shows -6.0 dB; committed with `git add -f`). Observation (not in scope, pre-existing MX5a layout): in the docked narrow mixer the extra-meters value "-6.0 dB" wraps onto two lines.

## Decisions
- Plugin-reported GR detection is category-or-name on a read-only parameter, because VST3 defines no GR flag; documented above. No fake 0.
- The strip merges plugin and built-in values with "deepest wins" (as MX5a does for built-ins).

## Deviations / notes
- `planning/CODEX-TASK.md`, `CODEX-LOG.md`, `CODEX-REPORT.md` were already modified on entry (runner/other agents); my commits include those files with my STATE / log / report edits. An untracked `native/audio-service/src/PluginHost.cpp.tail.txt` pre-existed and was not committed.
- docs/MAP.md not regenerated: no module contract or dependency direction changed (a status field inside an existing shared-memory header, one optional event field).
- No real third-party plugins were run (stubs only).

## Follow-ups
None required. Possible later: a real-plugin GR check (needs MM_REAL_PLUGIN_TESTS=1 and a manager schedule) to see which commercial plugins match the name rule.
