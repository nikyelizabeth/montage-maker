// DAW-E6c cp2: main's performance poller (src/main/audioPerf.ts): getPerf only while the panel is open, 2 Hz, never piles up,
// validated reports only, nothing after close/dispose, nothing on an older service.
import assert from 'node:assert/strict'
import test from 'node:test'
import { PERF_POLL_MS, PerfPoller } from '../src/main/audioPerf'
import type { AudioReply } from '../src/shared/audioProtocol'
import type { PerfReport } from '../src/shared/music/perfDiagnostics'

const good = {
  windowMs: 500, sampleRate: 48000, bufferFrames: 256, workers: 0, cpuLoad: 0.2, xruns: 0, callbackOverruns: 0, lateCommands: 0,
  missingFrames: 0, playing: false, position: 0, nodes: [{ track: 't1', load: 0.1, peak: 0.2 }], master: { load: 0, peak: 0 }, cores: [0.2], timing: true,
}

function fake(version = 18) {
  const sent: Record<string, unknown>[] = []
  const pending: (() => void)[] = []
  let next: unknown = good
  let hold = false
  return {
    sent, protocolVersion: version, set result(r: unknown) { next = r }, set hold(h: boolean) { hold = h }, release: () => pending.splice(0).forEach((f) => f()),
    request: (r: Record<string, unknown>): Promise<AudioReply> => {
      sent.push(r)
      const reply = { type: 'reply', id: 1, ok: true, result: next } as AudioReply
      return hold ? new Promise((res) => pending.push(() => res(reply))) : Promise.resolve(reply)
    },
  }
}
function timers() {
  const live = new Map<number, () => void>()
  let n = 0
  return { live, periods: [] as number[], tick: () => [...live.values()].forEach((f) => f()),
    setInterval(fn: () => void, ms: number) { this.periods.push(ms); live.set(++n, fn); return n },
    clearInterval(h: unknown) { live.delete(h as number) } }
}
const flush = () => new Promise((r) => setImmediate(r))
const make = (version = 18) => {
  const svc = fake(version), t = timers(), out: PerfReport[] = []
  const p = new PerfPoller({ service: svc as never, emit: (r) => out.push(r), timers: t })
  return { svc, t, out, p }
}

test('closed panel: no request at all', async () => {
  const { svc, t } = make()
  t.tick(); await flush()
  assert.equal(svc.sent.length, 0)
})

test('open: asks at once and every 500 ms; emits the validated report; close stops it', async () => {
  const { svc, t, out, p } = make()
  p.watch(true); await flush()
  assert.deepEqual(svc.sent, [{ type: 'getPerf' }])
  assert.deepEqual(t.periods, [PERF_POLL_MS])
  assert.equal(PERF_POLL_MS, 500)
  assert.equal(out.length, 1)
  assert.equal(out[0].nodes[0].track, 't1')
  t.tick(); await flush()
  assert.equal(svc.sent.length, 2)
  p.watch(false)
  assert.equal(p.watching, false)
  t.tick(); await flush()
  assert.equal(svc.sent.length, 2, 'no request once closed')
})

test('a slow reply is not stacked; a reply after close is dropped; bad shapes are dropped', async () => {
  const { svc, t, out, p } = make()
  svc.hold = true
  p.watch(true)
  t.tick(); t.tick()
  assert.equal(svc.sent.length, 1, 'one request in flight at a time')
  p.watch(false)
  svc.release(); await flush()
  assert.equal(out.length, 0, 'reply after close is not broadcast')
  svc.hold = false
  svc.result = { ...good, cpuLoad: -1 }
  p.watch(true); await flush()
  assert.equal(out.length, 0, 'invalid report dropped')
})

test('older service (protocol < 18) and disposed poller never ask', async () => {
  const old = make(17)
  old.p.watch(true); await flush()
  assert.equal(old.svc.sent.length, 0)
  const { svc, t, p } = make()
  p.watch(true); await flush()
  p.dispose()
  t.tick(); await flush()
  assert.equal(svc.sent.length, 1)
  assert.equal(t.live.size, 0)
})
