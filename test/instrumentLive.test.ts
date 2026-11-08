import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LiveInstruments, hasInstrumentClips, type LiveReply } from '../src/main/instrumentLive'

const SR = 48000
const section = (notes: { tick: number; duration: number }[], mute = false): Parameters<LiveInstruments['start']>[0] => ({
  sampleRate: SR,
  tempoMap: [{ tick: 0, bpm: 120 }],
  timeSigMap: [{ bar: 1, num: 4, den: 4 }],
  tracks: [{ id: 'syn', type: 'instrument', name: 'S', gainDb: 0, pan: 0, mute, solo: false }],
  midi: { formatVersion: 1, clips: [{ id: 'c1', trackId: 'syn', startTick: 0, lengthTicks: 480 * 200, notes: notes.map((n, i) => ({ id: `n${i}`, ...n, channel: 0, pitch: 60, velocity: 100 })), events: [] }] }
}) as never

function fake(clock = 1000, failOn?: string) {
  const log: Record<string, unknown>[] = []
  return {
    log,
    request: async (req: Record<string, unknown>): Promise<LiveReply> => {
      log.push(req)
      if (req['type'] === failOn) return { ok: false, error: `${failOn} refused` }
      if (req['type'] === 'midiStatus') return { ok: true, result: { clock } }
      return { ok: true, result: {} }
    }
  }
}
const types = (f: { log: Record<string, unknown>[] }): unknown[] => f.log.map((r) => r['type'])

test('sampler track: each distinct sample streams once, zones carry handles, clips unload after retire, load failure unloads and sends nothing', async () => {
  const f = fake()
  const calls: string[] = []
  let h = 100
  const loader = {
    load: async (m: string) => { calls.push('load:' + m); return { ok: true as const, handle: ++h } },
    unload: async (x: number) => { calls.push('unload:' + x) }
  }
  const plan = { voices: 4, zones: [{ media: 'a', rootNote: 60 }, { media: 'a', lowNote: 61, highNote: 72, rootNote: 66 }, { media: 'b' }] }
  const live = new LiveInstruments(f, undefined, { plan: () => plan, loader })
  const r = await live.start(section([{ tick: 0, duration: 120 }]), 0, false)
  assert.deepEqual(r, { ok: true, tracks: 1 })
  assert.deepEqual(calls, ['load:a', 'load:b'])
  const prep = f.log.find((q) => q['type'] === 'instrumentPrepare') as { tracks: { voice?: unknown; sampler: { voices: number; zones: { clip: number }[] } }[] }
  assert.deepEqual(prep.tracks[0]!.sampler.zones.map((z) => z.clip), [101, 101, 102])
  assert.equal(prep.tracks[0]!.sampler.voices, 4)
  assert.equal(prep.tracks[0]!.voice, undefined)
  await live.stop()
  assert.deepEqual(calls.slice(2), ['unload:101', 'unload:102'])
  assert.equal(f.log.at(-1)!['type'], 'instrumentRetire')

  const f2 = fake()
  const calls2: string[] = []
  const loader2 = { load: async (m: string) => { calls2.push('load:' + m); return m === 'bad' ? { ok: false as const, error: 'no audio' } : { ok: true as const, handle: 7 } }, unload: async (x: number) => { calls2.push('unload:' + x) } }
  const live2 = new LiveInstruments(f2, undefined, { plan: () => ({ zones: [{ media: 'a' }, { media: 'bad' }] }), loader: loader2 })
  const r2 = await live2.start(section([{ tick: 0, duration: 120 }]), 0, false)
  assert.equal(r2.ok, false)
  assert.deepEqual(calls2, ['load:a', 'load:bad', 'unload:7'])
  assert.equal(f2.log.length, 0, 'nothing is sent to the service when a sample fails')
})

// DAW-D10b cp1 (QA rec 4): resync with stale refs, and a lock/stop while playing, must unload every handle after the host retires.
test('sampler handles are unloaded after retire on stop (lock) and before a restart reloads fresh refs', async () => {
  const log: string[] = []
  const f = {
    request: async (req: Record<string, unknown>): Promise<LiveReply> => {
      log.push(String(req['type']))
      return req['type'] === 'midiStatus' ? { ok: true, result: { clock: 1000 } } : { ok: true, result: {} }
    }
  }
  let h = 200
  let stale = true
  const loader = {
    load: async (m: string) => {
      if (stale && m === 'old') { log.push('load:old(stale)'); return { ok: false as const, error: 'Sample media is not available: old' } }
      log.push('load:' + m)
      return { ok: true as const, handle: ++h }
    },
    unload: async (x: number) => { log.push('unload:' + x) }
  }
  let media = 'old'
  const live = new LiveInstruments(f, undefined, { plan: () => ({ zones: [{ media }] }), loader })
  const r1 = await live.start(section([{ tick: 0, duration: 120 }]), 0, false)
  assert.equal(r1.ok, false, 'a stale reference fails the start explicitly')
  assert.equal(log.includes('instrumentPrepare'), false)
  assert.equal(live.active, false)
  log.length = 0
  media = 'new' // resync gave a fresh ref
  stale = false
  assert.equal((await live.start(section([{ tick: 0, duration: 120 }]), 0, false)).ok, true)
  assert.deepEqual(log.slice(0, 2), ['load:new', 'instrumentPrepare'])
  log.length = 0
  await live.stop() // lock while playing
  const retire = log.indexOf('instrumentRetire')
  const unload = log.indexOf('unload:201')
  assert.ok(retire >= 0 && unload > retire, `unload after retire: ${log.join(',')}`)
  assert.equal(live.active, false)
  log.length = 0
  await live.stop()
  assert.equal(log.includes('unload:201'), false, 'handles are never unloaded twice')
})

test('stop while samples are loading unloads them and never prepares a host', async () => {
  const log: string[] = []
  const f = { request: async (req: Record<string, unknown>): Promise<LiveReply> => { log.push(String(req['type'])); return { ok: true, result: { clock: 1000 } } } }
  let release!: () => void
  const gate = new Promise<void>((r) => { release = r })
  const loader = {
    load: async () => { await gate; return { ok: true as const, handle: 301 } },
    unload: async (x: number) => { log.push('unload:' + x) }
  }
  const live = new LiveInstruments(f, undefined, { plan: () => ({ zones: [{ media: 'a' }] }), loader })
  const starting = live.start(section([{ tick: 0, duration: 120 }]), 0, false)
  await new Promise((r) => setTimeout(r, 10))
  const stopping = live.stop()
  release()
  const r = await starting
  await stopping
  assert.equal(r.ok, false)
  assert.equal(log.includes('instrumentPrepare'), false)
  assert.ok(log.includes('unload:301'), `handle unloaded: ${log.join(',')}`)
})

test('hasInstrumentClips', () => {
  assert.equal(hasInstrumentClips({}), false)
  assert.equal(hasInstrumentClips(section([{ tick: 0, duration: 480 }])), true)
})

test('start prepares, activates, then feeds a lookahead window ahead of the clock; stop retires', async () => {
  const f = fake()
  const live = new LiveInstruments(f)
  const r = await live.start(section([{ tick: 0, duration: 120 }, { tick: 120, duration: 120 }, { tick: 480 * 60, duration: 120 }]), 0, false)
  assert.deepEqual(r, { ok: true, tracks: 1 })
  assert.deepEqual(types(f).slice(0, 4), ['instrumentPrepare', 'instrumentActivate', 'midiStatus', 'midiBatch'])
  const batch = f.log.find((q) => q['type'] === 'midiBatch') as { events: { sample: number; kind: string }[] }
  assert.equal(batch.events.length, 4, 'two notes inside 0.5 s lookahead (on+off each); the note 30 s away waits')
  assert.equal(batch.events[0]!.sample, 1000 + Math.round(0.02 * SR), 'first event sits at clock + lead')
  assert.equal(live.active, true)
  await live.stop()
  assert.equal(f.log.at(-1)!['type'], 'instrumentRetire')
  assert.equal(live.active, false)
  await live.stop()
  assert.equal(f.log.filter((q) => q['type'] === 'instrumentRetire').length, 1, 'a second stop sends nothing')
})

test('later ticks feed only what came into the window; each event is sent exactly once', async () => {
  const f = fake()
  const clock = { v: 1000 }
  const svc = { request: async (q: Record<string, unknown>): Promise<LiveReply> => { f.log.push(q); return q['type'] === 'midiStatus' ? { ok: true, result: { clock: clock.v } } : { ok: true, result: {} } } }
  const live = new LiveInstruments(svc)
  await live.start(section([{ tick: 0, duration: 120 }, { tick: 480 * 4, duration: 120 }]), 0, false)
  const first = live.sent
  await live.tick()
  assert.equal(live.sent, first, 'clock has not moved: nothing new')
  clock.v += SR * 2
  await live.tick()
  assert.equal(live.sent, 4)
  await live.tick()
  const events = f.log.filter((q) => q['type'] === 'midiBatch').flatMap((q) => (q as { events: { eventId: number }[] }).events)
  assert.deepEqual(events.map((e) => e.eventId), [0, 1, 2, 3])
})

test('a refused prepare or activate leaves nothing running and reports the reason', async () => {
  for (const failOn of ['instrumentPrepare', 'instrumentActivate']) {
    const f = fake(1000, failOn)
    const live = new LiveInstruments(f)
    const r = await live.start(section([{ tick: 0, duration: 480 }]), 0, false)
    assert.equal(r.ok, false)
    assert.match((r as { error: string }).error, new RegExp(failOn))
    assert.equal(live.active, false)
    assert.ok(!types(f).includes('midiBatch'))
    if (failOn === 'instrumentActivate') assert.ok(types(f).includes('instrumentRetire'), 'a prepared host is retired when activation fails')
  }
})

test('a refused batch stops the host and reports; no auto-resume', async () => {
  const errors: string[] = []
  const f = fake(1000, 'midiBatch')
  const live = new LiveInstruments(f, (m) => errors.push(m))
  await live.start(section([{ tick: 0, duration: 480 }]), 0, false)
  assert.equal(live.active, false)
  assert.equal(errors.length, 1)
  assert.match(errors[0]!, /refused/)
  assert.equal(f.log.at(-1)!['type'], 'instrumentRetire')
})

test('muted instrument tracks host nothing and send no request', async () => {
  const f = fake()
  const live = new LiveInstruments(f)
  assert.deepEqual(await live.start(section([{ tick: 0, duration: 480 }], true), 0, false), { ok: true, tracks: 0 })
  assert.equal(f.log.length, 0)
  assert.equal(live.active, false)
})

test('QA 7b: a refused first midiBatch makes start fail and retires the host', async () => {
  const f = fake(1000, 'midiBatch')
  const live = new LiveInstruments(f)
  const r = await live.start(section([{ tick: 0, duration: 120 }]), 0, false)
  assert.equal(r.ok, false)
  assert.equal(live.active, false)
  assert.equal(f.log.filter((q) => q['type'] === 'instrumentRetire').length, 1)
})

test('QA 7b: a rejecting request at any step retires exactly once', async () => {
  for (const step of ['instrumentPrepare', 'instrumentActivate', 'midiStatus', 'midiBatch']) {
    const log: Record<string, unknown>[] = []
    const live = new LiveInstruments({
      request: async (q) => {
        log.push(q)
        if (q['type'] === step) throw new Error('boom')
        return q['type'] === 'midiStatus' ? { ok: true, result: { clock: 1000 } } : { ok: true, result: {} }
      }
    })
    const r = await live.start(section([{ tick: 0, duration: 120 }]), 0, false)
    assert.equal(r.ok, false, step)
    assert.equal(live.active, false, step)
    assert.equal(log.filter((q) => q['type'] === 'instrumentRetire').length, 1, step)
  }
})

test('QA 7b: overlapping starts end with one active host and the older start is the one that stops', async () => {
  const f = fake()
  const live = new LiveInstruments(f)
  const s = section([{ tick: 0, duration: 120 }])
  const [a, b] = await Promise.all([live.start(s, 0, false), live.start(s, 0, false)])
  assert.equal(a.ok && b.ok, true)
  assert.equal(live.active, true)
  const t = types(f)
  const lastPrepare = t.lastIndexOf('instrumentPrepare')
  assert.equal(t.slice(lastPrepare).includes('instrumentRetire'), false, 'no retire after the newest prepare')
  await live.stop()
})

test('start from a later position begins at sample 0 of the window (locate)', async () => {
  const f = fake()
  const live = new LiveInstruments(f)
  await live.start(section([{ tick: 0, duration: 120 }, { tick: 480 * 2, duration: 120 }]), SR, false) // 1 s = beat 3
  const batch = f.log.find((q) => q['type'] === 'midiBatch') as { events: { sample: number; kind: string }[] }
  assert.equal(batch.events[0]!.kind, 'noteOn')
  assert.equal(batch.events[0]!.sample, 1000 + Math.round(0.02 * SR))
})
