import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMusicAnalyser, type MusicDeps } from '../src/main/library/musicAnalysis'
import type { MusicSnapshot } from '../src/shared/music/musicAnalysisStore'
import type { MusicDetection } from '../src/shared/music/musicDetect'
import type { LoopSource } from '../src/main/library/loopFind'

/** NF-6 cp2: the main-side analyser with fake decode/detect/persist. */
const SR = 48000
const sources: Record<string, LoopSource> = {
  open: { ref: 'C:/lib/a.wav', contentHash: 'a'.repeat(64), sampleRate: SR, protected: false },
  prot: { ref: 'mmenc://x', contentHash: 'b'.repeat(64), sampleRate: SR, protected: true }
}
const detection: MusicDetection = { sampleRate: SR, tempo: { bpm: 100, confidence: 0.7, beats: [0, 28800] }, key: { tonic: 2, mode: 'minor', confidence: 0.8 }, chords: [] }

function fake(): { deps: MusicDeps; writes: MusicSnapshot[]; detects: number[]; stored: { snap: unknown } } {
  const writes: MusicSnapshot[] = []
  const detects: number[] = []
  const stored = { snap: null as unknown }
  return {
    writes, detects, stored,
    deps: {
      lookup: async (id) => sources[id] ?? null,
      decode: async () => new Float32Array(SR),
      detect: async (s) => { detects.push(s.length); await new Promise((r) => setTimeout(r, 5)); return detection },
      persist: async (snap) => { writes.push(structuredClone(snap)) },
      restore: async () => stored.snap
    }
  }
}

test('detect stores, persists shared items only, and shares one job for concurrent requests', async () => {
  const f = fake()
  const a = createMusicAnalyser(f.deps)
  const [r1, r2] = await Promise.all([a.detect('open'), a.detect('open')])
  assert.ok(r1.ok && r2.ok)
  assert.equal(f.detects.length, 1)
  assert.equal(f.writes.length, 1)
  assert.equal((await a.stored('open'))?.bpm, 100)
  const p = await a.detect('prot')
  assert.ok(p.ok)
  assert.equal(f.writes.length, 1, 'a protected item never triggers a write')
  assert.ok(!JSON.stringify(f.writes).includes('b'.repeat(64)))
  assert.equal((await a.detect('missing')).ok, false)
})

test('corrections need a detection, are validated, persist for shared items and reset with null', async () => {
  const f = fake()
  const a = createMusicAnalyser(f.deps)
  assert.deepEqual(await a.correct('open', { bpm: 120 }), { ok: false, error: 'Analyse this item first.' })
  await a.detect('open')
  const bad = await a.correct('open', { bpm: 1 })
  assert.equal(bad.ok, false)
  const good = await a.correct('open', { bpm: 50 })
  assert.ok(good.ok && good.music.bpm === 50 && good.music.corrected.tempo)
  assert.equal(f.writes.at(-1)!.corrections.length, 1)
  const reset = await a.correct('open', null)
  assert.ok(reset.ok && reset.music.bpm === 100 && !reset.music.corrected.tempo)
  // Protected corrections stay in memory and go on lock.
  await a.detect('prot')
  const w = f.writes.length
  assert.ok((await a.correct('prot', { key: null })).ok)
  assert.equal(f.writes.length, w)
  a.clearPrivate()
  assert.equal(await a.stored('prot'), null)
  assert.ok(await a.stored('open'))
})

test('a protected area locked during the job drops the result', async () => {
  const f = fake()
  let locked = false
  const deps: MusicDeps = { ...f.deps, lookup: async (id) => (id === 'prot' && locked ? null : sources[id] ?? null), detect: async () => { locked = true; return detection } }
  const a = createMusicAnalyser(deps)
  assert.equal((await a.detect('prot')).ok, false)
  locked = false
  assert.equal(await a.stored('prot'), null)
})

test('a restored snapshot answers without a new detection', async () => {
  const f = fake()
  const first = createMusicAnalyser(f.deps)
  await first.detect('open')
  await first.correct('open', { key: { tonic: 7, mode: 'major' } })
  f.stored.snap = JSON.parse(JSON.stringify(f.writes.at(-1)))
  const g = fake()
  g.stored.snap = f.stored.snap
  const second = createMusicAnalyser(g.deps)
  const s = await second.stored('open')
  assert.equal(s?.key?.tonic, 7)
  assert.equal(g.detects.length, 0)
})

test('L3: a null restore is not cached — a later unlock loads the saved snapshot', async () => {
  const f = fake()
  // First session wrote a shared snapshot; it is still on disk but locked → restore returns null.
  const prior = createMusicAnalyser(f.deps)
  await prior.detect('open')
  await prior.correct('open', { key: { tonic: 7, mode: 'major' } })
  const snap = JSON.parse(JSON.stringify(f.writes.at(-1)))
  let locked = true
  const restores: unknown[] = []
  const deps: MusicDeps = {
    ...f.deps,
    restore: async () => {
      const v = locked ? null : snap
      restores.push(v)
      return v
    }
  }
  const a = createMusicAnalyser(deps)
  assert.equal(await a.stored('open'), null)
  assert.equal(restores.length, 1)
  locked = false
  // Without the L3 fix, the null restore would stay cached and this would stay empty.
  const s = await a.stored('open')
  assert.equal(restores.length, 2)
  assert.equal(s?.key?.tonic, 7)
})
