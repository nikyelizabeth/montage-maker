import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMusicAnalyser, IMPORT_QUEUE_MAX, type MusicDeps } from '../src/main/library/musicAnalysis'
import { detectMusic } from '../src/shared/music/musicDetect'
import type { LoopSource } from '../src/main/library/loopFind'

/** R14-beats cp3: an imported audio item is analysed in the background, one at a time; protected results stay in memory. */
const SR = 44100

/** 8 s of 120 bpm clicks (the same fixture style as musicDetect.test.ts). */
function clickTrack(bpm: number, seconds: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * SR))
  const period = (60 / bpm) * SR
  const len = Math.round(0.04 * SR)
  for (let k = 0; ; k++) {
    const start = Math.round(k * period)
    if (start >= out.length) break
    for (let i = 0; i < len && start + i < out.length; i++) {
      const t = i / SR
      out[start + i] += 0.6 * Math.exp(-i / (0.006 * SR)) * (Math.sin(2 * Math.PI * 900 * t) + 0.5 * Math.sin(2 * Math.PI * 1800 * t))
    }
  }
  return out
}

function setup(over: Partial<Record<string, LoopSource>> = {}): { deps: MusicDeps; log: string[]; writes: number; sealedWrites: string[]; running: { now: number; max: number } } {
  const log: string[] = []
  const running = { now: 0, max: 0 }
  const sealedWrites: string[] = []
  const sources: Record<string, LoopSource> = {
    a1: { ref: 'mmlib:a1', contentHash: 'a'.repeat(64), sampleRate: SR, protected: false },
    a2: { ref: 'mmlib:a2', contentHash: 'b'.repeat(64), sampleRate: SR, protected: false },
    p1: { ref: 'mmlib:p1', contentHash: 'c'.repeat(64), sampleRate: SR, protected: true },
    ...over
  } as Record<string, LoopSource>
  const state = { writes: 0 }
  const deps: MusicDeps = {
    lookup: async (id) => sources[id] ?? null,
    decode: async (s) => { log.push(`decode:${s.ref}`); return clickTrack(120, 8) },
    detect: async (samples, rate) => {
      running.now++; running.max = Math.max(running.max, running.now)
      await new Promise((r) => setTimeout(r, 5))
      const d = detectMusic(samples, rate)
      running.now--
      return d
    },
    persist: async () => { state.writes++ },
    restore: async () => null,
    sealed: { read: async () => null, write: async (id) => { sealedWrites.push(id) } }
  }
  return { deps, log, get writes() { return state.writes }, sealedWrites, running }
}

test('an imported audio item is detected: bpm, beats, onsets and downbeats are stored and readable', async () => {
  const t = setup()
  const a = createMusicAnalyser(t.deps)
  assert.equal(await a.stored('a1'), null)
  await a.analyseOnImport('a1')
  const m = await a.stored('a1')
  assert.ok(m, 'stored after the import hook ran')
  console.log(`import fixture: bpm ${m.bpm}, ${m.beats.length} beats, ${m.onsets.length} onsets, ${m.downbeats.length} bar starts, beatsPerBar ${m.beatsPerBar}`)
  assert.ok(m.bpm !== null && Math.abs(m.bpm - 120) < 0.5)
  assert.ok(m.beats.length >= 14, 'about 16 beats in 8 s')
  assert.ok(m.onsets.length >= 14)
  assert.ok(m.downbeats.length >= 3 && m.downbeats.every((d) => m.beats.includes(d)), 'bar starts are a subset of the beats')
  assert.equal(t.writes, 1, 'a shared result is persisted once')
})

test('imports are analysed one at a time, in order, and failures do not stop the queue', async () => {
  const t = setup()
  const a = createMusicAnalyser(t.deps)
  await Promise.all([a.analyseOnImport('a1'), a.analyseOnImport('missing'), a.analyseOnImport('a2')])
  assert.deepEqual(t.log, ['decode:mmlib:a1', 'decode:mmlib:a2'])
  assert.equal(t.running.max, 1)
  assert.ok(await a.stored('a1') && await a.stored('a2'))
})

test('a protected item is analysed but kept in memory: nothing sealed, nothing in the shared snapshot', async () => {
  const t = setup()
  const a = createMusicAnalyser(t.deps)
  await a.analyseOnImport('p1')
  assert.ok(await a.stored('p1'), 'available in memory')
  assert.deepEqual(t.sealedWrites, [])
  assert.equal(t.writes, 0, 'the shared snapshot is not written')
  // A correction by the user is what seals it (existing behaviour).
  const r = await a.correct('p1', { bpm: 100 })
  assert.ok(r.ok)
  assert.deepEqual(t.sealedWrites, ['p1'])
  a.clearPrivate()
  assert.equal((await createMusicAnalyser(t.deps).stored('p1')), null, 'a lock drops the in-memory result')
})

test('the import queue is bounded', async () => {
  const t = setup()
  const a = createMusicAnalyser(t.deps)
  const turns: Promise<void>[] = []
  for (let i = 0; i < IMPORT_QUEUE_MAX + 25; i++) turns.push(a.analyseOnImport('nope'))
  await Promise.all(turns)
  assert.deepEqual(t.log, [])
})
