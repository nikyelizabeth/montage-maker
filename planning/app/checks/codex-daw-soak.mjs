// check: oneoff owner=codex-daw-soak retire-after=never
// Real native service benchmark; node --import ./test/ts-hooks.mjs planning/app/checks/codex-daw-soak.mjs
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import '../../../test/ts-hooks.mjs' // hw.ps1 runs plain node; the hooks make .ts imports load as ES modules
const { AudioService, devServiceBinaryPath, nativeServiceOptions } = await import('../../../src/main/audioService.ts')
const { DeviceController } = await import('../../../src/main/audioDevices.ts')
const { AudioEngineSession } = await import('../../../src/main/audioEngine.ts')
const { RecordingSession } = await import('../../../src/main/audioRecording.ts')
const { RecordingStore } = await import('../../../src/main/recordingStore.ts')
const { newInsert } = await import('../../../src/shared/audioInserts.ts')

const run = promisify(execFile)
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const seconds = Number(process.env.MM_SOAK_SECONDS ?? 610)
assert.ok(Number.isFinite(seconds) && seconds >= 10 && seconds <= 1800)
const binary = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
assert.ok(binary, 'build the real native service first')
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-codex-daw-soak-'))
const results = { date: new Date().toISOString(), secondsRequested: seconds, system: { platform: os.platform(), release: os.release(), cpu: os.cpus()[0]?.model, logicalProcessors: os.cpus().length, ramGiB: os.totalmem() / 2 ** 30 }, scenarios: [] }
const selection = process.argv[2] ?? process.env.MM_SOAK_KIND // argv form works under hw.ps1 (no env passing)
const resultFile = `docs/benchmarks/daw-1.6.6-${selection ?? 'combined'}-soak.json`
async function processNumbers(pid) {
  assert.ok(Number.isInteger(pid) && pid > 0)
  const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', `$p = Get-Process -Id ${pid}; [pscustomobject]@{ cpuSeconds = $p.TotalProcessorTime.TotalSeconds; workingSet = $p.WorkingSet64; privateBytes = $p.PrivateMemorySize64 } | ConvertTo-Json -Compress`], { windowsHide: true, timeout: 10000 })
  return JSON.parse(stdout)
}
async function scenario(kind) {
  const stats = []
  const svc = new AudioService({ ...binary, args: [...(binary.args ?? []), '--test-hooks', '--stream-test-recording'], startTimeoutMs: 15000, requestTimeoutMs: 15000, eventCoalesceMs: 5, onEvent: (event) => { if (event.name === 'engineStats') stats.push(event.data) } })
  const engine = new AudioEngineSession(svc)
  const ctl = new DeviceController(svc, 'native')
  let recording
  let clockRunning = false
  let clock
  const item = { kind, samples: [] }
  results.scenarios.push(item)
  try {
    assert.equal(await svc.ensureStarted(), true)
    let inputCount = 4
    let rate = 48000
    if (kind === 'null') {
      assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: rate, bufferFrames: 512, manual: true })).ok)
      assert.ok((await svc.request({ type: 'setNullInput', channels: 4 })).ok)
    } else {
      const devices = await ctl.devices('wasapi-shared')
      if (!devices.ok) { item.untested = `Device enumeration refused: ${devices.error}`; return }
      item.hardware = devices.value
      const output = devices.value.outputs.find((device) => device.isDefault) ?? devices.value.outputs[0]
      if (!output) { item.untested = 'No real output device'; return }
      const input = devices.value.inputs.find((device) => device.channels >= 4)
      inputCount = input ? 4 : 0
      const opened = await ctl.open({ backend: 'wasapi-shared', outputId: output.id, ...(input ? { inputId: input.id } : {}), sampleRate: rate, bufferFrames: 512 })
      if (!opened.ok) { item.untested = `Device open refused: ${opened.error}`; return }
      rate = opened.value.sampleRate
      item.device = opened.value
      if (!input) item.recordingUntested = 'No input device reporting at least four channels; real-output playback still measured'
    }
    item.sampleRate = rate
    const graph = { master: 0.05, tracks: Array.from({ length: 8 }, (_, i) => ({ id: `t${i}`, gain: 0.5, pan: (i - 3.5) / 4, clips: [{ start: 0, length: rate * (seconds + 60), source: { kind: 'sine', freq: 110 + 37 * i, amp: 0.02 } }] })) }
    assert.ok((await engine.setGraph(graph)).ok)
    for (let i = 0; i < 8; i++) {
      const type = ['eq', 'highpass', 'lowpass', 'compressor', 'limiter', 'gate', 'delay', 'reverb'][i]
      assert.ok((await engine.setInsert(`t${i}`, 0, newInsert(`fx${i}`, type))).ok)
    }
    item.workload = '8 synthetic sine tracks through actual native graph; one each EQ/highpass/lowpass/compressor/limiter/gate/delay/reverb; quiet master'
    if (inputCount) {
      const key = randomBytes(32)
      const domain = randomBytes(16).toString('hex')
      const store = new RecordingStore(path.join(work, kind), () => ({ protected: true, domain, key: () => key }))
      recording = new RecordingSession(svc, { available: () => true, capture: { store, sampleRate: () => rate, mediaDir: path.join(work, kind, 'media') } })
      assert.ok((await recording.configure([[0], [1], [2], [3]])).ok)
      for (let i = 0; i < 4; i++) assert.ok((await recording.setTrack(i, { armed: true, monitor: 'off' })).ok)
      assert.ok((await recording.start()).ok)
      item.recording = '4 mono inputs, real RecordingSession IPC drain and encrypted crash-safe RecordingStore disk sink'
    } else assert.ok((await engine.transport({ action: 'play' })).ok)
    if (kind === 'null') {
      // The existing deterministic input hook requires a manual clock. Pace it against wall time;
      // this measures real recording/pump/disk cost, not native callback scheduling deadlines.
      item.clock = 'manual null clock, advanced against wall time in <=4096-frame steps'
      clockRunning = true
      const clockStart = performance.now()
      clock = (async () => {
        let advanced = 0
        while (clockRunning) {
          const due = Math.floor((performance.now() - clockStart) * rate / 1000 / 512) * 512
          if (due > advanced) {
            const frames = Math.min(4096, due - advanced)
            const reply = await svc.request({ type: 'advanceNull', frames })
            assert.ok(reply.ok, reply.error)
            advanced += frames
          } else await wait(5)
        }
      })()
    }
    const start = performance.now()
    const cpu = process.cpuUsage()
    const first = await processNumbers(svc.pid)
    const initialStats = stats.at(-1) ?? {}
    while (performance.now() - start < seconds * 1000) {
      await wait(Math.min(10000, Math.max(1, seconds * 1000 - (performance.now() - start))))
      const native = await processNumbers(svc.pid)
      const now = performance.now()
      const current = stats.at(-1) ?? {}
      const rec = recording?.state.last
      item.samples.push({ seconds: (now - start) / 1000, native, runner: { rss: process.memoryUsage().rss, heapUsed: process.memoryUsage().heapUsed, cpu: process.cpuUsage(cpu) }, engine: current, recording: rec })
      console.log(`${kind}: ${Math.round((now - start) / 1000)}s/${seconds}s, native private ${(native.privateBytes / 2 ** 20).toFixed(1)} MiB, runner RSS ${(process.memoryUsage().rss / 2 ** 20).toFixed(1)} MiB, xruns ${current.xruns}, lost ${rec?.tracks?.map((track) => track.lostFrames).join('/') ?? 'n/a'}`)
      assert.equal(svc.status, 'ready', 'service remained alive')
      if (recording) assert.equal(recording.hasOpenTake, true, 'capture remained active')
    }
    const last = item.samples.at(-1)
    const steady = item.samples.filter((sample) => sample.seconds >= 60)
    const tail = steady.at(-1) ?? last
    const base = steady[0] ?? last
    const summary = item.summary = {
      elapsedSeconds: last.seconds,
      nativeCpuOneCorePercent: (last.native.cpuSeconds - first.cpuSeconds) / last.seconds * 100,
      runnerCpuOneCorePercent: (last.runner.cpu.user + last.runner.cpu.system) / 1e6 / last.seconds * 100,
      callbackCpuMean: stats.reduce((sum, stat) => sum + Number(stat.cpuLoad ?? 0), 0) / stats.length,
      callbackCpuPeak: Math.max(...stats.map((stat) => Number(stat.cpuPeak ?? 0))),
      xruns: Number(last.engine.xruns ?? 0) - Number(initialStats.xruns ?? 0),
      callbackOverruns: Number(last.engine.callbackOverruns ?? 0) - Number(initialStats.callbackOverruns ?? 0),
      nativePrivatePeakMiB: Math.max(...item.samples.map((sample) => sample.native.privateBytes)) / 2 ** 20,
      runnerRssPeakMiB: Math.max(...item.samples.map((sample) => sample.runner.rss)) / 2 ** 20,
      nativePrivateGrowthAfterWarmupMiB: (tail.native.privateBytes - base.native.privateBytes) / 2 ** 20,
      runnerRssGrowthAfterWarmupMiB: (tail.runner.rss - base.runner.rss) / 2 ** 20,
      memoryGrowthBoundMiB: 64
    }
    if (recording) {
      clockRunning = false
      await clock
      const stopped = await recording.stop()
      assert.ok(stopped.ok)
      item.take = recording.lastTake
      item.finalRecording = recording.state.last
      assert.equal(item.take?.finished, true)
      assert.ok(item.take.frames.every((frames) => frames > rate * (seconds - 2)))
      assert.ok(item.finalRecording.tracks.every((track) => track.lostFrames === 0))
    } else assert.ok((await engine.transport({ action: 'stop' })).ok)
    assert.ok(summary.nativePrivateGrowthAfterWarmupMiB < 64, 'native memory growth bound')
    assert.ok(summary.runnerRssGrowthAfterWarmupMiB < 64, 'capture runner memory growth bound')
    item.result = 'done'
    console.log(kind, JSON.stringify(summary))
  } catch (error) { item.result = 'failed'; item.error = String(error); console.error(item.error) }
  finally {
    clockRunning = false
    await clock?.catch(() => {})
    if (recording?.hasOpenTake) await recording.safeStop('quit').catch(() => {})
    await svc.stop()
    fs.mkdirSync('docs/benchmarks', { recursive: true })
    fs.writeFileSync(resultFile, JSON.stringify(results, null, 2))
  }
}
if (!selection || selection === 'null') await scenario('null')
if (!selection || selection === 'real') await scenario('real')
console.log('RESULT', results.scenarios.map((item) => ({ kind: item.kind, result: item.result, untested: item.untested, error: item.error })))
process.exitCode = results.scenarios.some((item) => item.result === 'failed') ? 1 : 0
