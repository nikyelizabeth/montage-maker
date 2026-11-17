import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSampleLoader, SAMPLER_HANDLE_BASE } from '../src/main/sampleLoader'

const input = async () => { throw new Error('unused') }
function mk(over: { pumpOk?: boolean; resolveOk?: boolean } = {}) {
  const loaded: number[] = []
  const unloaded: number[] = []
  const loader = createSampleLoader({
    pump: {
      async load(spec) { loaded.push(spec.handle); return over.pumpOk === false ? { ok: false as const, error: 'pump refused' } : { ok: true as const, frames: spec.frames } },
      async unload(h) { unloaded.push(h) },
    },
    resolve: async () => over.resolveOk === false ? { ok: false, error: 'gone' } : { ok: true, input, sourceChannels: 2, frames: 100 },
    sampleRate: () => 48000,
    ref: (m) => (m === 'missing' ? undefined : `ref:${m}`),
  })
  return { loader, loaded, unloaded }
}

test('loads into the sampler handle range, distinct handles', async () => {
  const { loader, loaded } = mk()
  const a = await loader.load('a'); const b = await loader.load('b')
  assert.ok(a.ok && b.ok)
  if (a.ok && b.ok) { assert.ok(a.handle >= SAMPLER_HANDLE_BASE); assert.notEqual(a.handle, b.handle) }
  assert.equal(loaded.length, 2)
})

test('unavailable, unresolved and refused media fail with a message', async () => {
  assert.deepEqual(await mk().loader.load('missing'), { ok: false, error: 'Sample media is not available: missing' })
  assert.deepEqual(await mk({ resolveOk: false }).loader.load('a'), { ok: false, error: 'gone' })
  assert.deepEqual(await mk({ pumpOk: false }).loader.load('a'), { ok: false, error: 'pump refused' })
})

test('a refused pump load unloads its own handle', async () => {
  const { loader, loaded, unloaded } = mk({ pumpOk: false })
  await loader.load('a')
  assert.deepEqual(unloaded, loaded)
  assert.equal(unloaded.length, 1)
})

// DAW-D10b cp1 (QA rec 2): ClipPump.load resolves only after endClip, so the loader must not report ready earlier.
test('load resolves only when the pump has written all pages (slow pump)', async () => {
  let finish!: () => void
  const written = new Promise<void>((r) => { finish = r })
  const loader = createSampleLoader({
    pump: { async load(spec) { await written; return { ok: true as const, frames: spec.frames } }, async unload() {} },
    resolve: async () => ({ ok: true, input, sourceChannels: 2, frames: 100 }),
    sampleRate: () => 48000,
    ref: (m) => `ref:${m}`,
  })
  let done = false
  const p = loader.load('a').then((r) => { done = true; return r })
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(done, false, 'not ready while pages are still being written')
  finish()
  assert.equal((await p).ok, true)
})

// R12b: big unprotected samples stream; protected ones, small ones and stream failures take the RAM path.
function mkStream(o: { plain: string | null; streamOk?: boolean; frames?: number }) {
  const pumped: number[] = [], streamed: number[] = [], pumpUnloaded: number[] = [], streamUnloaded: number[] = []
  const loader = createSampleLoader({
    pump: { async load(spec) { pumped.push(spec.handle); return { ok: true as const, frames: spec.frames } }, async unload(h) { pumpUnloaded.push(h) } },
    resolve: async () => ({ ok: true, input, sourceChannels: 2, frames: o.frames ?? 10_000_000 }),
    sampleRate: () => 48000,
    ref: (m) => `ref:${m}`,
    stream: {
      streamer: {
        wants: (frames) => frames > 1000,
        async load(spec) { if (o.streamOk === false) return { ok: false as const, error: 'cache full' }; streamed.push(spec.handle); return { ok: true as const, frames: spec.frames } },
        async unload(h) { streamUnloaded.push(h) },
        has: (h) => streamed.includes(h),
      },
      plainRef: async () => o.plain,
    },
  })
  return { loader, pumped, streamed, pumpUnloaded, streamUnloaded }
}

test('big unprotected samples stream, unload goes to the streamer', async () => {
  const t = mkStream({ plain: 'C:/s.wav' })
  const r = await t.loader.load('a')
  assert.ok(r.ok)
  assert.deepEqual([t.streamed.length, t.pumped.length], [1, 0])
  if (r.ok) await t.loader.unload(r.handle)
  assert.deepEqual([t.streamUnloaded.length, t.pumpUnloaded.length], [1, 0])
})

test('protected, small and failed streams stay RAM-resident', async () => {
  const prot = mkStream({ plain: null })
  await prot.loader.load('a')
  assert.deepEqual([prot.streamed.length, prot.pumped.length], [0, 1])
  const small = mkStream({ plain: 'C:/s.wav', frames: 100 })
  await small.loader.load('a')
  assert.deepEqual([small.streamed.length, small.pumped.length], [0, 1])
  const failed = mkStream({ plain: 'C:/s.wav', streamOk: false })
  assert.equal((await failed.loader.load('a')).ok, true)
  assert.deepEqual([failed.streamed.length, failed.pumped.length], [0, 1])
})

test('unload forwards to the pump', async () => {
  const { loader, unloaded } = mk()
  await loader.unload(SAMPLER_HANDLE_BASE)
  assert.deepEqual(unloaded, [SAMPLER_HANDLE_BASE])
})
