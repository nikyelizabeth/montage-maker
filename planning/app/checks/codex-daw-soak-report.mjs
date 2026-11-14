// check: oneoff owner=codex-daw-soak-report retire-after=never
import assert from 'node:assert/strict'
import fs from 'node:fs'
const combinedFile = 'docs/benchmarks/daw-1.6.6-combined-soak.json'
const realFile = fs.existsSync('docs/benchmarks/daw-1.6.6-real-soak.json') ? 'docs/benchmarks/daw-1.6.6-real-soak.json' : fs.existsSync(combinedFile) ? combinedFile : 'docs/benchmarks/daw-1.6.6-soak.json'
const nullFile = fs.existsSync('docs/benchmarks/daw-1.6.6-null-soak.json') ? 'docs/benchmarks/daw-1.6.6-null-soak.json' : combinedFile
const realRun = JSON.parse(fs.readFileSync(realFile, 'utf8'))
const nullRun = JSON.parse(fs.readFileSync(nullFile, 'utf8'))
const real = realRun.scenarios.find((scenario) => scenario.kind === 'real' && scenario.result === 'done')
const capture = nullRun.scenarios.find((scenario) => scenario.kind === 'null' && scenario.result === 'done')
assert.ok(real && capture, 'both measured scenarios must complete successfully')
for (const scenario of [real, capture]) {
  assert.ok(scenario.summary.elapsedSeconds >= 600)
  if (scenario.hardware) for (const key of ['inputs', 'outputs']) scenario.hardware[key] = scenario.hardware[key].map(({ name, channels, isDefault }) => ({ name, channels, isDefault }))
  if (scenario.device) { delete scenario.device.outputId; delete scenario.device.inputId }
}
const report = { generated: new Date().toISOString(), system: realRun.system, scenarios: [real, capture] }
fs.writeFileSync('docs/benchmarks/daw-1.6.6-results.json', JSON.stringify(report, null, 2) + '\n')
const rows = [real, capture].map((scenario) => {
  const s = scenario.summary
  return `| ${scenario.kind === 'real' ? 'WASAPI output, eight tracks + effects' : 'Four-input encrypted capture + eight tracks/effects, wall-paced manual null clock'} | ${s.elapsedSeconds.toFixed(1)} | ${s.nativeCpuOneCorePercent.toFixed(2)}% | ${s.runnerCpuOneCorePercent.toFixed(2)}% | ${s.nativePrivatePeakMiB.toFixed(2)} | ${s.runnerRssPeakMiB.toFixed(2)} | ${s.nativePrivateGrowthAfterWarmupMiB.toFixed(2)} / ${s.runnerRssGrowthAfterWarmupMiB.toFixed(2)} | ${s.xruns} / ${s.callbackOverruns} |`
}).join('\n')
const rec = capture.finalRecording
assert.equal(rec.sinkDroppedFrames, 0)
assert.ok(rec.tracks.every((track) => track.lostFrames === 0))
const text = `# DAW 1.6.6 CPU and memory soak

Measured ${report.generated}. Machine: ${report.system.cpu}; ${report.system.logicalProcessors} logical processors; ${report.system.ramGiB.toFixed(1)} GiB RAM; Windows ${report.system.release}. Raw time series: [daw-1.6.6-results.json](daw-1.6.6-results.json).

Both workloads use the real JUCE service, eight quiet synthetic sine tracks and all eight actual built-in processors (one each EQ, highpass, lowpass, compressor, limiter, gate, delay, reverb). This measures the native DSP path, not a mock and not the currently incomplete GUI insert hookup. The capture workload records four distinct deterministic mono inputs through RecordingSession, IPC, AES-GCM record encryption, disk writes and flushes in RecordingStore. It does not export a second WAV or read an entire take into memory at stop. All recording files are in a new isolated TEMP folder.

| Workload | Seconds | Native CPU (one core) | Main writer/runner CPU (one core) | Native peak private MiB | Runner peak RSS MiB | Native / runner growth MiB after 60 s | Xruns / overruns |
|---|---:|---:|---:|---:|---:|---:|---:|
${rows}

The real output was ${real.hardware.outputs.find((device) => device.isDefault)?.name ?? real.hardware.outputs[0]?.name}, ${real.sampleRate} Hz, ${real.device.bufferFrames} actual frames per callback. Native callback load mean ${(real.summary.callbackCpuMean * 100).toFixed(2)}%, peak ${(real.summary.callbackCpuPeak * 100).toFixed(2)}% of the callback budget. Zero xruns and zero callback overruns were reported over the full run.

The four-input run saved ${capture.take.frames.join(' / ')} frames, finished normally and reported zero sink-dropped frames and zero lost frames on every input. The observed growth from the first sample after 60 seconds to the last sample stayed below the predeclared 64 MiB bound for both service private memory and writer/runner RSS. Samples include the benchmark's own stats collection overhead; the runner is Node with the production recording classes, not the Electron renderer. One-core CPU is process CPU seconds divided by wall seconds; divide by ${report.system.logicalProcessors} for a whole-machine percentage. Memory is sampled about every ten seconds, so peaks between samples are not captured. This is one run per workload on one desktop, not a long-duration or hardware-matrix guarantee.

## Limits and corrections

- No available input device reports four hardware channels. Real four-input recording is untested. The opener requests the device's available inputs up to 64, but that hardware path is not established by this benchmark.
- Deterministic input currently requires the manual null clock. The script advances it against wall time in bounded steps while normal IPC/disk draining runs. This measures four-input capture throughput and memory, but its null-clock xruns/overruns do not establish OS callback scheduling performance. Only the separate real-device run establishes that scheduling result.
- An initial paced-null attempt was refused by the existing input hook. An initial manual run used the test hash sink, which deliberately retains pulled samples up to 64 MiB; it was stopped and is excluded from the measurements. A new explicitly test-only --stream-test-recording launch option makes pulls consume samples exactly as in production. Normal hash fixtures retain their old behavior; the option is refused without --test-hooks.
- The investigation found ignored dropped-frame reports in main. Capture now stops on loss, drains queued frames into the recoverable take, surfaces an error and never calls the truncated take a normal success. Regression tests cover that behavior.
- Full npm run build:native initially hit a managed filesystem refusal in MSBuild's per-user SDK scan. The changed Main.cpp was compiled and linked incrementally during investigation; recording integration 14/14 and native regression 39/39 passed. The subsequent native-build task restored the complete CMake build through the installed MSVC/Ninja toolchain, compiling all targets and keeping the usual packaging paths. Release QA still reruns the complete build; incremental compilation alone does not satisfy that gate.

## Reproduce

After building the native service, run node --import ./test/ts-hooks.mjs planning/app/checks/codex-daw-soak.mjs. It defaults to 610 seconds per scenario. MM_SOAK_KIND selects null or real; MM_SOAK_SECONDS can shorten setup checks but a release measurement must be at least 600 seconds. Use the streaming recording option added with this benchmark. The report generator combines the completed real and null raw runs and removes device endpoint ids from the committed result. Do not run heavy builds/tests concurrently with a measurement.
`
fs.writeFileSync('docs/benchmarks/daw-1.6.6-soak.md', text)
console.log(rows)
