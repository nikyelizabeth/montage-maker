import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createMusicAnalyser, type MusicDeps } from '../src/main/library/musicAnalysis'
import { sealedMusicFiles, sealedMusicName } from '../src/main/library/musicAnalysisSealed'
import type { MusicSnapshot } from '../src/shared/music/musicAnalysisStore'
import type { MusicDetection } from '../src/shared/music/musicDetect'
import type { LoopSource } from '../src/main/library/loopFind'
import { getAnalyser } from '../src/shared/mediaIndex'
import { registerMusicAnalyserKeys } from '../src/shared/music/analysis'

/** NF-6 UI cp2: protected items' detection + correction sealed with the area key; lock -> unlock keeps the correction. */
const SR = 48000
const HASH = 'c'.repeat(64)
const prot: LoopSource = { ref: 'mmlib:prot-item', contentHash: HASH, sampleRate: SR, protected: true }
const detection: MusicDetection = {
  sampleRate: SR,
  tempo: { bpm: 97, confidence: 0.6, beats: [0, 29691] },
  key: { tonic: 9, mode: 'minor', confidence: 0.7 },
  chords: [{ startSample: 0, endSample: 29691, root: 9, quality: 'min', confidence: 0.8 }]
}

async function setup(): Promise<{ dir: string; deps: MusicDeps; unlocked: { on: boolean }; writes: MusicSnapshot[]; detects: { n: number } }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-music-sealed-'))
  const key = randomBytes(32)
  const domain = randomBytes(16).toString('hex')
  const unlocked = { on: true }
  const files = sealedMusicFiles(dir, domain, () => (unlocked.on ? key : null))
  const writes: MusicSnapshot[] = []
  const detects = { n: 0 }
  return {
    dir, unlocked, writes, detects,
    deps: {
      lookup: async (id) => (id === 'p1' && unlocked.on ? prot : null),
      decode: async () => new Float32Array(SR * 2),
      detect: async () => { detects.n++; return detection },
      persist: async (s) => { writes.push(structuredClone(s)) },
      restore: async () => null,
      sealed: files
    }
  }
}

async function allBytes(dir: string): Promise<Buffer> {
  const names = await readdir(dir)
  return Buffer.concat(await Promise.all(names.map((n) => readFile(path.join(dir, n)))))
}

test('protected detection + correction are sealed: no plaintext on disk, never the shared snapshot', async () => {
  const t = await setup()
  try {
    const a = createMusicAnalyser(t.deps)
    assert.ok((await a.detect('p1')).ok)
    const c = await a.correct('p1', { bpm: 194, key: null, chords: [{ startSample: 0, endSample: 1000, root: null, quality: null }] })
    assert.ok(c.ok && c.music.bpm === 194)
    assert.deepEqual(await readdir(t.dir), [sealedMusicName('p1')], 'one sealed file, named by a hash of the item id')
    const bytes = await allBytes(t.dir)
    assert.equal(bytes.subarray(0, 6).toString('latin1'), 'MMENC2')
    // Needles must be long enough that random ciphertext cannot contain them by chance
    // (a 2-byte 'p1' appeared in ~0.5% of runs with a random key); the id is checked quoted and as the ref.
    for (const needle of [HASH, '"bpm"', '194', 'detection', 'correction', 'minor', '"p1"', 'mmlib:prot-item']) {
      assert.equal(bytes.includes(Buffer.from(needle)), false, `no plaintext ${needle}`)
    }
    assert.equal(t.writes.length, 0, 'the shared snapshot (profile app file) is never written for a protected item')
  } finally {
    await rm(t.dir, { recursive: true, force: true })
  }
})

test('lock -> unlock: the correction is still there (read back from the sealed file); locked: unavailable', async () => {
  const t = await setup()
  try {
    const a = createMusicAnalyser(t.deps)
    await a.detect('p1')
    await a.correct('p1', { bpm: 48.5 })
    // lock: memory cleared, area key gone
    t.unlocked.on = false
    a.clearPrivate()
    assert.equal(await a.stored('p1'), null)
    assert.equal((await a.correct('p1', { bpm: 60 })).ok, false)
    // unlock: the record comes back from disk, no re-detection
    t.unlocked.on = true
    const back = await a.stored('p1')
    assert.ok(back)
    assert.equal(back.bpm, 48.5)
    assert.equal(back.corrected.tempo, true)
    assert.equal(back.key?.tonic, 9)
    assert.equal(t.detects.n, 1, 'no second analysis')
    // a fresh analyser (restart) reads it too; reset to detected is sealed again
    const b = createMusicAnalyser(t.deps)
    const reset = await b.correct('p1', null)
    assert.ok(reset.ok && reset.music.bpm === 97 && !reset.music.corrected.tempo)
    const c = createMusicAnalyser(t.deps)
    assert.equal((await c.stored('p1'))?.bpm, 97)
  } finally {
    await rm(t.dir, { recursive: true, force: true })
  }
})

test('a damaged or wrong-key sealed file is ignored (re-analysed), never trusted', async () => {
  const t = await setup()
  try {
    const a = createMusicAnalyser(t.deps)
    await a.detect('p1')
    await writeFile(path.join(t.dir, sealedMusicName('p1')), Buffer.from('MMENC2 not really'))
    const b = createMusicAnalyser(t.deps)
    assert.equal(await b.stored('p1'), null)
    const other = sealedMusicFiles(t.dir, randomBytes(16).toString('hex'), () => randomBytes(32))
    assert.equal(await other.read('p1'), null)
  } finally {
    await rm(t.dir, { recursive: true, force: true })
  }
})

test('sealed music path uses the shared registered key-chords-tempo analyser (no second cache)', () => {
  registerMusicAnalyserKeys()
  const reg = getAnalyser('key-chords-tempo')
  assert.ok(reg && reg.sink === 'analysis-caches' && reg.version === 1)
})
