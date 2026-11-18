// DAW-E6-3 cp1: main's PDC poller (src/main/audioPdc.ts), the renderer-side notice check and formatters
// (src/shared/music/pdcDisplay.ts), and the relay's slot load figures (src/main/audioPluginSlots.ts).
import assert from 'node:assert/strict'
import test from 'node:test'
import { PDC_POLL_MS, PdcPoller, type PdcWireNotice } from '../src/main/audioPdc'
import { CPU_OVERLOAD, cpuPercent, latencyMs, latencySamplesText, validatePdcNotice } from '../src/shared/music/pdcDisplay'
import type { AudioEvent, AudioReply } from '../src/shared/audioProtocol'

const report = (total = 1024, tracks = [{ track: 't1', latencySamples: 1024 }]) => ({ totalSamples: total, limited: false, replans: 1, tracks })

function fakeService(version = 17) {
  const sent: Record<string, unknown>[] = []
  const ev: ((e: AudioEvent) => void)[] = []
  const ready: ((r: boolean) => void)[] = []
  let next: Record<string, unknown> = report()
  const pending: (() => void)[] = []
  let hold = false
  return {
    sent, set result(r: Record<string, unknown>) { next = r }, set hold(h: boolean) { hold = h }, release: () => pending.splice(0).forEach((f) => f()),
    fire: (name: AudioEvent['name'], data: Record<string, unknown>) => ev.forEach((f) => f({ type: 'event', name, data })),
    restart: () => ready.forEach((f) => f(true)),
    protocolVersion: version,
    request: (r: Record<string, unknown>): Promise<AudioReply> => {
      sent.push(r)
      const reply: AudioReply = { type: 'reply', id: 1, ok: true, result: next }
      if (!hold) return Promise.resolve(reply)
      return new Promise((res) => pending.push(() => res(reply)))
    },
    addEventListener: (f: (e: AudioEvent) => void) => { ev.push(f) },
    addReadyListener: (f: (r: boolean) => void) => { ready.push(f); return () => {} },
  }
}
function fakeTimers() {
  const live = new Map<number, () => void>()
  let n = 0
  return { live, tick: () => [...live.values()].forEach((f) => f()), periods: [] as number[],
    setInterval(fn: () => void, ms: number) { this.periods.push(ms); live.set(++n, fn); return n },
    clearInterval(h: unknown) { live.delete(h as number) } }
}
const flush = () => new Promise((r) => setImmediate(r))
const make = (version = 17) => {
  const svc = fakeService(version), timers = fakeTimers(), out: PdcWireNotice[] = []
  const p = new PdcPoller({ service: svc as never, emit: (n) => out.push(n), timers })
  return { svc, timers, out, p }
}

test('poke asks getPdc once and emits ids + numbers only; same figures are not re-sent', async () => {
  const { svc, out, p } = make()
  p.poke(); await flush()
  assert.deepEqual(svc.sent, [{ type: 'getPdc' }])
  assert.deepEqual(out, [{ ...report(), masterSamples: 0, outputSamples: 1024, duringRecording: false, changed: false, lowLatency: false, liveSamples: 1024 }], 'old service: master 0, output = total, low-latency off, live = total')
  p.poke(); await flush()
  assert.equal(out.length, 1, 'unchanged report is not broadcast again')
  svc.result = report(768, [{ track: 't1', latencySamples: 768 }]); p.poke(); await flush()
  assert.equal(out.length, 2)
  assert.deepEqual(Object.keys(out[1]).sort(), ['changed', 'duringRecording', 'limited', 'liveSamples', 'lowLatency', 'masterSamples', 'outputSamples', 'replans', 'totalSamples', 'tracks'])
})

test('3589aab: masterSamples/outputSamples parsed with and without the fields; an outputSamples change alone is a change', async () => {
  const { svc, out, p } = make()
  svc.result = { ...report(), masterSamples: 0, outputSamples: 1024, extra: 'ignored' }; p.poke(); await flush()
  assert.equal(out.length, 1)
  assert.deepEqual({ m: out[0].masterSamples, o: out[0].outputSamples }, { m: 0, o: 1024 })
  assert.equal('extra' in out[0], false, 'unknown service keys do not travel on')
  svc.result = { ...report(), masterSamples: 72, outputSamples: 1096 }; p.poke(); await flush()
  assert.equal(out.length, 2, 'only the output latency changed (master limiter added)')
  assert.deepEqual({ m: out[1].masterSamples, o: out[1].outputSamples, t: out[1].totalSamples }, { m: 72, o: 1096, t: 1024 })
  svc.result = report(); p.poke(); await flush()
  assert.equal(out.length, 3, 'back to an old-service reply: output = total again, a change')
  assert.deepEqual({ m: out[2].masterSamples, o: out[2].outputSamples }, { m: 0, o: 1024 })
  svc.fire('pdcChanged', { ...report(), masterSamples: 72, outputSamples: 1096, duringRecording: false })
  assert.deepEqual({ m: out[3].masterSamples, o: out[3].outputSamples }, { m: 72, o: 1096 }, 'pdcChanged forwards them too')
  svc.fire('pdcChanged', { ...report(), outputSamples: -1, duringRecording: false })
  svc.fire('pdcChanged', { ...report(), masterSamples: 1.5, duringRecording: false })
  assert.equal(out.length, 4, 'a bad optional field drops the event')
})

test('protocol < 17: never asks', async () => {
  const { svc, p } = make(16)
  p.poke(); p.watch(true); await flush()
  assert.equal(svc.sent.length, 0)
})

test('a poke while a request runs is followed by exactly one more', async () => {
  const { svc, p } = make()
  svc.hold = true
  p.poke(); p.poke(); p.poke()
  assert.equal(svc.sent.length, 1)
  svc.release(); await flush()
  assert.equal(svc.sent.length, 2)
  svc.release(); await flush()
  assert.equal(svc.sent.length, 2)
})

test('Mix view open polls every 500 ms (2 Hz); closed stops polling', async () => {
  const { svc, timers, p } = make()
  assert.equal(PDC_POLL_MS, 500)
  p.watch(true); await flush()
  assert.deepEqual(timers.periods, [500])
  assert.equal(svc.sent.length, 1, 'first figures right away')
  timers.tick(); await flush(); timers.tick(); await flush()
  assert.equal(svc.sent.length, 3)
  p.watch(true)
  assert.equal(timers.live.size, 1, 'a second open does not add a timer')
  p.watch(false)
  assert.equal(timers.live.size, 0)
  assert.equal(p.watching, false)
})

test('pdcChanged passes through (also when unchanged) with duringRecording; a bad event is dropped', async () => {
  const { svc, out } = make()
  svc.fire('pdcChanged', { ...report(), duringRecording: true })
  svc.fire('pdcChanged', { ...report(), duringRecording: true })
  svc.fire('pdcChanged', { ...report(), duringRecording: 'yes' })
  svc.fire('pdcChanged', { totalSamples: -1, limited: false, replans: 0, tracks: [], duringRecording: false })
  assert.equal(out.length, 2)
  assert.equal(out[0].duringRecording, true)
  assert.equal(out[0].changed, true)
})

test('a pluginSlot event and a service restart ask again; dispose stops everything', async () => {
  const { svc, timers, out, p } = make()
  svc.fire('pluginSlot', {}); await flush()
  assert.equal(svc.sent.length, 1)
  svc.restart(); await flush()
  assert.equal(svc.sent.length, 2)
  assert.equal(out.length, 2, 'a new service reports again even with the same figures')
  p.watch(true); p.dispose()
  assert.equal(timers.live.size, 0)
  p.poke(); svc.fire('pdcChanged', { ...report(), duringRecording: true }); await flush()
  assert.equal(svc.sent.length, 3, 'only the watch(true) poll before dispose')
  assert.equal(out.length, 2)
})

test('validatePdcNotice: accepts the wire shape, refuses bad shapes', () => {
  const ok = validatePdcNotice({ ...report(), duringRecording: false, changed: true })
  assert.deepEqual(ok && { ...ok, tracks: { ...ok.tracks } }, { totalSamples: 1024, masterSamples: 0, outputSamples: 1024, limited: false, tracks: { t1: 1024 }, duringRecording: false, changed: true, lowLatency: false, liveSamples: 1024 })
  const withOut = validatePdcNotice({ ...report(), masterSamples: 72, outputSamples: 1096, duringRecording: false, changed: true })
  assert.deepEqual(withOut && { m: withOut.masterSamples, o: withOut.outputSamples }, { m: 72, o: 1096 })
  for (const bad of [null, [], { ...report(), duringRecording: false },
    { ...report(), masterSamples: -1, duringRecording: false, changed: false }, { ...report(), outputSamples: 'x', duringRecording: false, changed: false }, { ...report(), duringRecording: false, changed: false, totalSamples: 1.5 },
    { ...report(1024, [{ track: '', latencySamples: 1 }]), duringRecording: false, changed: false },
    { ...report(1024, [{ track: 't', latencySamples: -1 }]), duringRecording: false, changed: false },
    { ...report(), tracks: 'x', duringRecording: false, changed: false }]) assert.equal(validatePdcNotice(bad), null)
})

test('formatters: ms with 1 decimal, samples, CPU percent, overload threshold', () => {
  assert.equal(latencyMs(512, 48000), '10.7 ms')
  assert.equal(latencyMs(0, 48000), '0.0 ms')
  assert.equal(latencyMs(512, 0), '– ms')
  assert.equal(latencySamplesText(512), '512 samples')
  assert.equal(cpuPercent(0.192), '19 %')
  assert.equal(cpuPercent(20), '>999 %')
  assert.equal(cpuPercent(0.002), '<1 %')
  assert.equal(cpuPercent(0), '0 %')
  assert.equal(CPU_OVERLOAD, 0.9)
})
