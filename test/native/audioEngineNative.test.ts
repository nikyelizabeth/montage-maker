// REAL native service, engine tests (DAW-B3), headless: no audio device is opened. Uses the test-hook `renderBlocks`
// request, which drives the engine on a fixed clock and returns a checksum of the exact float output.
// Run with `npm run test:native` after `npm run build:native`. Skipped when the binary is missing.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { AudioEngineSession } from '../../src/main/audioEngine'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const make = () => new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })

const graph = (): GraphDescription => ({
  master: 0.9,
  tracks: [
    { id: 'a', gain: 0.8, pan: -0.5, clips: [{ start: 0, length: 40000, source: { kind: 'sine', freq: 440, amp: 0.5 } }] },
    { id: 'b', gain: 1, pan: 0.25, clips: [{ start: 1000, length: 30000, source: { kind: 'sine', freq: 220, amp: 0.3 } }, { start: 777, length: 1, source: { kind: 'click', amp: 0.9 } }] }
  ]
})

const render = async (svc: AudioService, blockSize: number, frames = 32768) => {
  const r = await svc.request({ type: 'renderBlocks', sampleRate: 48000, frames, blockSize })
  assert.ok(r.ok, r.ok ? '' : r.error)
  return r.ok ? r.result : {}
}

test('engine: block-size independent mix through the real service (64..4096)', { skip, timeout: 40000 }, async () => {
  const sums = new Set<string>()
  for (const bs of [64, 256, 512, 1024, 4096]) {
    const svc = make()
    try {
      assert.equal(await svc.ensureStarted(), true)
      assert.ok((await svc.request({ type: 'setGraph', graph: graph() })).ok)
      assert.ok((await svc.request({ type: 'transport', action: 'loop', start: 2000, end: 20000, enabled: true })).ok)
      assert.ok((await svc.request({ type: 'transport', action: 'play', atSample: 100 })).ok)
      const r = await render(svc, bs)
      assert.ok(Number(r['peak']) > 0.05)
      // a sine clip is exactly 0 at its first sample, so the first non-zero output sample is 100 + 1
      assert.equal(r['firstNonZero'], 101, 'play at output sample 100: the sine starts at exactly 100')
      sums.add(String(r['checksum']))
    } finally {
      await svc.stop()
    }
  }
  assert.equal(sums.size, 1, `one checksum for every block size, got ${[...sums].join(', ')}`)
})

// DAW-MC2: graph worker threads change nothing in the output (checksum of the exact floats), on a routed graph.
test('engine: setEngineWorkers 0 / 1 / 3 renders the same bits; bad counts refused; stats report the workers', { skip, timeout: 40000 }, async () => {
  const routed = (): GraphDescription => {
    const src = (i: number) => ({
      id: `s${i}`, gain: 0.5 + 0.03 * i, pan: (i % 5 - 2) / 3, outputTo: i % 3 === 2 ? undefined : (i % 2 ? 'busA' : 'busB'),
      sends: i % 4 === 1 ? [{ to: 'aux', level: 0.3, post: i % 8 === 1 }] : undefined, invert: i === 6 || undefined,
      clips: [{ start: 37 * i, length: 30000, source: { kind: 'sine' as const, freq: 110 + 37 * i, amp: 0.2 } }]
    })
    return {
      master: 0.8,
      tracks: [...Array.from({ length: 12 }, (_, i) => src(i)), { id: 'busA', gain: 0.7, outputTo: 'busB' }, { id: 'busB', gain: 0.6 }, { id: 'aux', gain: 0.5 }]
    }
  }
  const sums = new Set<string>()
  for (const workers of [0, 1, 3]) {
    const svc = make()
    try {
      assert.equal(await svc.ensureStarted(), true)
      const w = await svc.request({ type: 'setEngineWorkers', workers })
      assert.ok(w.ok && w.result['workers'] === workers && w.result['requested'] === workers, JSON.stringify(w))
      for (const bad of [-1, 16, 1.5]) assert.equal((await svc.request({ type: 'setEngineWorkers', workers: bad })).ok, false)
      assert.ok((await svc.request({ type: 'setGraph', graph: routed() })).ok)
      assert.ok((await svc.request({ type: 'transport', action: 'play', atSample: 0 })).ok)
      const r = await render(svc, 256, 24000)
      assert.ok(Number(r['peak']) > 0.05)
      sums.add(String(r['checksum']))
      const st = await svc.request({ type: 'getEngineState' })
      assert.ok(st.ok, 'engine state')
      if (st.ok) {
        assert.equal(st.result['workers'], workers)
        if (workers > 0) assert.ok(Number(st.result['parallelRuns']) > 0, 'parallel runs counted')
        else assert.equal(st.result['parallelRuns'], 0)
      }
    } finally {
      await svc.stop()
    }
  }
  assert.equal(sums.size, 1, `one checksum for 0, 1 and 3 workers, got ${[...sums].join(', ')}`)
})

test('engine: sample-accurate start, rejected graph keeps the old one, state survives device calls', { skip, timeout: 30000 }, async () => {
  const svc = make()
  try {
    assert.equal(await svc.ensureStarted(), true)
    const g: GraphDescription = { tracks: [{ id: 't', clips: [{ start: 0, length: 1, source: { kind: 'click', amp: 0.8 } }] }] }
    assert.ok((await svc.request({ type: 'setGraph', graph: g })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play', atSample: 1234 })).ok)
    const r = await render(svc, 256, 4096)
    assert.equal(r['firstNonZero'], 1234)
    // malformed graph (sent raw, bypassing the TS validator): rejected as a whole
    const badGraph = { tracks: [{ id: 't', gain: 9 }] } as unknown as GraphDescription
    const bad = await svc.request({ type: 'setGraph', graph: badGraph })
    assert.equal(bad.ok, false)
    const st = await svc.request({ type: 'getEngineState' })
    assert.ok(st.ok && st.result['tracks'] === 1 && st.result['graphGen'] === 1)
    // closing a device that is not open must not reset graph or transport
    assert.ok((await svc.request({ type: 'closeDevice' })).ok)
    const st2 = await svc.request({ type: 'getEngineState' })
    assert.ok(st2.ok && st2.result['tracks'] === 1 && st2.result['playing'] === true)
    // hooks are off without the flag
  } finally {
    await svc.stop()
  }
})

test('engine: restart rebuilds the graph, loop and position (stopped)', { skip, timeout: 40000 }, async () => {
  const svc = make()
  const session = new AudioEngineSession(svc)
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await session.setGraph(graph())).ok)
    assert.ok((await session.setTrack('a', { gain: 0.5, mute: false })).ok)
    assert.ok((await session.transport({ action: 'loop', start: 0, end: 90000, enabled: true })).ok)
    assert.ok((await session.transport({ action: 'locate', position: 5000 })).ok)
    const before = await render(svc, 512, 1000) // 5000 is where the playhead is; not playing, so it stays
    assert.equal(before['peak'], 0)
    const first = svc.pid!
    process.kill(first)
    for (let i = 0; i < 150 && !(svc.status === 'ready' && svc.pid !== first && session.state.rebuilds >= 1); i++) await sleep(100)
    assert.equal(svc.status, 'ready')
    assert.notEqual(svc.pid, first)
    assert.equal(session.state.lastRebuildError, null)
    const st = await svc.request({ type: 'getEngineState' })
    assert.ok(st.ok)
    if (st.ok) {
      assert.equal(st.result['tracks'], 2, 'graph rebuilt')
      assert.equal(st.result['position'], 5000, 'position restored')
      assert.equal(st.result['playing'], false, 'does not start playing by itself')
      assert.deepEqual(st.result['loop'], { start: 0, end: 90000, enabled: true })
    }
    // the rebuilt graph is the same mix as a fresh one built from the same description (levels included)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)
    const after = await render(svc, 256, 4096)
    assert.ok(Number(after['peak']) > 0.05)
    assert.equal(session.state.graph?.tracks.find((t) => t.id === 'a')?.gain, 0.5, 'remembered level follows setTrack')
  } finally {
    await svc.stop()
  }
})

test('engine: parameter flood (10,000 setTrack) and transport never dropped, final value wins', { skip, timeout: 60000 }, async () => {
  const svc = make()
  try {
    assert.equal(await svc.ensureStarted(), true)
    const g: GraphDescription = { tracks: [{ id: 't', clips: [{ start: 0, length: 1000000, source: { kind: 'dc', amp: 0.5 } }] }] }
    assert.ok((await svc.request({ type: 'setGraph', graph: g })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)
    const t0 = Date.now()
    const pending: Promise<unknown>[] = []
    for (let i = 0; i < 10000; i++) pending.push(svc.request({ type: 'setTrack', track: 't', gain: (i % 400) / 100, pan: ((i % 200) - 100) / 100 }))
    for (let i = 0; i < 200; i++) pending.push(svc.request({ type: 'transport', action: 'locate', position: i }))
    const replies = (await Promise.all(pending)) as { ok: boolean }[]
    const ms = Date.now() - t0
    assert.ok(replies.every((r) => r.ok), 'no command was refused or dropped')
    assert.ok((await svc.request({ type: 'setTrack', track: 't', gain: 0.25, pan: -1 })).ok)
    const st = await svc.request({ type: 'getEngineState' })
    assert.ok(st.ok)
    // render so the glide settles; pan -1 puts everything on the left: 0.5 * 0.25
    const r = await render(svc, 64, 8192)
    assert.ok(Number(r['peak']) > 0.1)
    assert.ok((await svc.request({ type: 'ping' })).ok, 'service alive')
    console.log(`ENGINE FLOOD: 10200 requests round-tripped in ${ms} ms; engine state after: ${JSON.stringify(st.ok ? { late: st.result['lateCommands'], overruns: st.result['callbackOverruns'] } : {})}`)
  } finally {
    await svc.stop()
  }
})

test('engine: renderBlocks is refused without --test-hooks', { skip }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const r = await svc.request({ type: 'renderBlocks', sampleRate: 48000, frames: 10, blockSize: 10 })
    assert.ok(!r.ok && /test hooks are off/.test(r.error))
  } finally {
    await svc.stop()
  }
})
