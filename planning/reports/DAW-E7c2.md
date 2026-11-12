# DAW-E7c2 — plugin parameter automation (native apply)
Agent: claude-opus
Result: done

## Journey status
Music Studio automation: volume, pan, plugin dry/wet AND plugin parameter lanes now play in hosted VST3 plugins, live and in
offline renders/exports, with identical values on identical content samples. Master pan lanes are still stored but not played.
No journey regression: npm test, test:native, test:rt, test:handoff green.

## What / why
Checkpoints (task 3570b1, DAW-E7c cp4):
1. **Design + review** (97a2daa4): spec `docs/spec/2026-11-12-automation-native-apply.md` section 8. JUCE's VST3 host passes
   parameter changes only at offset 0 of `processBlock` (`juce_VST3PluginFormatImpl.h` ~2505), so the host splits blocks at
   change points. To keep live (handoff blocks) and offline (lockstep segments) identical, values are anchored to a 32-sample
   CONTENT grid (`q(s)` = lane at the start of the sample's 32-sample cell). senior-engineer (sonnet): approve with changes; all
   findings accepted in 8.6 (crossfade concern confirmed already safe: the outgoing graph is mixed dry, so only the current
   graph's lanes reach an insert).
2. **Engine side** (3d1eebd4): handoff region version 4 — ToHost slot carries `ParamEvt {id, offset, value}` x `maxParams`
   (= 16 x (ceil(blockFrames/32) + 1), derived in `RegionLayout::compute()`, stored in the former `reserved` header word and
   checked by `matches()`; a v3 host/region is refused). `HandoffClient` writes the entries beside the block (live + lockstep);
   `HandoffServer::pump` copies them once and validates them for 7-argument procs. `PluginInsert` moves segment entries into the
   adapter block with dedupe, in-place replace at the same offset and an offset-0 carry of ids sent during the previous block
   (stale ids forgotten after one block; a 17th id dropped + counted). `Automation` gains up to 16 param lanes per (node,
   insert); `Engine::fillParams` fills one insert's changes just before it runs (per-participant buffer, memory-locked).
3. **Host side** (this commit): `mm-plugin-host` builds `ParamID -> AudioProcessorParameter*` at load (decimal VST3 ParamID of
   `HostedAudioProcessorParameter`), splits each block at the offsets where a value differs from the last one it set, calls
   `setValue` before each sub-block; MIDI rebased per sub-block, the scratch path covers the sub-range. New test-only VST3
   `MirageStubParam` (one continuous `gain` parameter, legacy ParamID 0).
4. **Reply + help**: `ignored` no longer counts pluginParam lanes (only > 16 per insert, unknown tracks, master pan);
   `docs/help/music/view-modes.md` "What you hear" says plugin parameter lanes play (up to 16 per plugin, updated every 32
   samples).

## Tests (real output)
- `npm run test:handoff` (new script; mm-plugin-handoff-test.exe): ALL PASSED — incl. "parameter ramp through PluginInsert:
  live (2 blocks late) = lockstep = q(content sample) exactly, any segment sizes, no allocation", "dedupe, carry ..., cap exactly
  filled, 17th id dropped", "host side: parameter entries copied once and validated", layout v4 / v3 refused.
- `npm run test:rt`: ALL PASSED at 0/1/3 workers incl. "DAW-E7c2: plugin parameter lane through the insert path: output = input x
  q(content) after the insert latency, exact" (0 allocations; 16 lanes per insert played, the 17th + an unknown track ignored).
- `test/native/automationNative.test.ts`: 2/2 — new "DAW-E7c2: pluginParam lane on the stub param plugin: offline exact per
  sample, live equals offline" (offline: every sample = dry x q(s); live via manual null clock + real-time bounce: "output latency
  512, 10976 samples equal the offline render").
- automation/pluginEngine/pluginSlot/audioRender native after cp2: 26/26.
- Full `npm test`: tests 4138, pass 4135, fail 0, skipped 3.
- `npm run test:native`: tests 108, pass 106, fail 0, skipped 2 (real ASIO driver, real installed plugins: gated).
- `npm run typecheck` ok; `npm run build:native` ok; `npm run build` ok; `npm run docs:map` regenerated (1825 files).
- First run of the new native test failed (4096 mismatches): JUCE's short `AudioParameterFloat` constructor snaps to 0.01 steps;
  the stub now uses a continuous `NormalisableRange`. Not a product issue (real plugins define their own ranges).

## Deviations
- `native/audio-service/CMakeLists.txt` (not in Owns) gained the `mm_host_stub_param` target — needed for the stub the task
  asks for; stub source is `native/audio-service/test/host_stub_param.cpp` (repo convention, not a `stubs/` folder).
- `package.json`: added `test:handoff` (the handoff test binary had no npm script; direct exe calls are refused in agent sessions).
- No TS/renderer change; the setAutomation wire format (protocol 20) and Main.cpp unchanged.

## Documented limits (spec 8.1 / 8.6)
- Parameter values move on a 32-sample grid (a hold step up to 31 samples late; a ramp is a 32-sample staircase).
- Live equals offline only for plugins whose output does not depend on block size (FFT/look-ahead/oversampling plugins differ).
- The plugin's own editor may not follow automated values; a lane that ends leaves the plugin at its last value.
- When a snapshot swaps one of 16 automated parameters for another, the new one starts one handoff block later (counted).

## Follow-ups (not queued; candidates for the manager)
- Measure hosting cost of sub-block splitting with real plugins (grid 64 fallback) — needs the owner-scheduled real-plugin run.
- Instrument-slot (slot -1) parameter and dry/wet lanes; master pan (unchanged from DAW-E7c).

## Manager: delete
- `Testing/` (untracked, empty CTest output folder from a probe `ctest -N` run).

## Commits
- 97a2daa4 cp1 design + review
- 3d1eebd4 cp2 engine side + region v4
- (this commit) cp3 + cp4 host side, stub, native test, help line, report
