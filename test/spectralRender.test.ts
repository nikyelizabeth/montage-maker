import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { renderSpectralRepair, type SpectralRenderParams } from '../src/main/spectralRender'
import type { decodeToStereo } from '../src/main/audioDecode'
import type { DerivedDest } from '../src/main/derivedAudio'
import type { RenderSink } from '../src/main/audioRender'
import { spectralRenderCommands } from '../src/shared/music/spectralCommands'
import { spectrogram, type SpectralRecipe } from '../src/shared/music/spectralRepair'
import { emptyMusicSection, applyMusicCommand } from '../src/shared/music/model'

const RATE = 8000
const N = RATE * 2
const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex')

/** A 440 Hz tone plus a 100 Hz "hum" of equal level, stereo. */
function fixture(): Float32Array {
  const s = new Float32Array(N * 2)
  for (let i = 0; i < N; i++) {
    const v = 0.2 * Math.sin((2 * Math.PI * 440 * i) / RATE) + 0.2 * Math.sin((2 * Math.PI * 100 * i) / RATE)
    s[2 * i] = v; s[2 * i + 1] = v
  }
  return s
}
const fakeDecode = (pcm: Float32Array): typeof decodeToStereo =>
  async function* () {
    const step = 4096
    for (let at = 0; at < pcm.length; at += step * 2) yield { offsetFrames: at / 2, samples: pcm.subarray(at, Math.min(pcm.length, at + step * 2)) }
    return pcm.length / 2
  }

function memDest(): { dest: DerivedDest; got: { bytes: Uint8Array | null; aborted: boolean; ref: string } } {
  const got = { bytes: null as Uint8Array | null, aborted: false, ref: 'mem:repaired.wav.mmenc' }
  const parts: Uint8Array[] = []
  const sink: RenderSink = {
    write: async (d) => { parts.push(Uint8Array.from(d)) },
    commit: async () => { got.bytes = Buffer.concat(parts) },
    abort: async () => { got.aborted = true }
  }
  return { dest: { open: async () => ({ sink, ref: got.ref }) }, got }
}

function recipeFor(hash: string): SpectralRecipe {
  return { id: 'sr-1', trackId: 't1', clipId: 'c1', sourceHash: hash, engine: 1, regions: [{ id: 'r1', t0: 0, t1: N, f0: 80, f1: 120, mode: 'attenuate', amountDb: 48 }] }
}

function energyAt(wav: Uint8Array, hz: number): number {
  const dv = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
  const mono = new Float32Array((wav.length - 44) / 8)
  for (let i = 0; i < mono.length; i++) mono[i] = dv.getFloat32(44 + i * 8, true)
  const sg = spectrogram(mono, 2048)
  const bin = Math.round((hz / (RATE / 2)) * (sg.bins - 1))
  const f = Math.floor(sg.frames / 2)
  return sg.db[f * sg.bins + bin]!
}

test('a plain file: the hum is reduced, the tone stays, the source file is untouched', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spectral-render-'))
  try {
    const file = path.join(dir, 'source.bin')
    fs.writeFileSync(file, Buffer.from('pretend this is the source file bytes'))
    const before = fs.readFileSync(file)
    const m = memDest()
    const pcm = fixture()
    const p: SpectralRenderParams = { recipe: recipeFor(sha(before)), media: { input: async () => ({ path: file }), sourceChannels: 2 }, bin: 'ffmpeg', sampleRate: RATE, dest: m.dest, newId: () => 'src-new', name: 'Repaired', decode: fakeDecode(pcm) }
    const r = await renderSpectralRepair(p)
    assert.ok(r.ok, JSON.stringify(r))
    assert.equal(r.source.id, 'src-new')
    assert.equal(r.source.channels, 2)
    assert.equal(r.source.contentHash, sha(m.got.bytes!))
    const humBefore = energyAt(wavOf(pcm), 100)
    const humAfter = energyAt(m.got.bytes!, 100)
    const toneBefore = energyAt(wavOf(pcm), 440)
    const toneAfter = energyAt(m.got.bytes!, 440)
    assert.ok(humBefore - humAfter > 20, `hum reduced by more than 20 dB (was ${humBefore.toFixed(1)}, now ${humAfter.toFixed(1)})`)
    assert.ok(Math.abs(toneBefore - toneAfter) < 3, `tone kept (was ${toneBefore.toFixed(1)}, now ${toneAfter.toFixed(1)})`)
    assert.deepEqual(fs.readFileSync(file), before, 'the source file is unchanged')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

function wavOf(pcm: Float32Array): Uint8Array {
  const out = new Uint8Array(44 + pcm.length * 4)
  const dv = new DataView(out.buffer)
  for (let i = 0; i < pcm.length; i++) dv.setFloat32(44 + i * 4, pcm[i]!, true)
  return out
}

test('a changed source is refused before anything is decoded or written', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spectral-render-'))
  try {
    const file = path.join(dir, 'source.bin')
    fs.writeFileSync(file, 'original')
    const recipe = recipeFor(sha(Buffer.from('original')))
    fs.writeFileSync(file, 'changed after the recipe was made')
    const m = memDest()
    let decoded = false
    const r = await renderSpectralRepair({ recipe, media: { input: async () => ({ path: file }), sourceChannels: 2 }, bin: 'ffmpeg', sampleRate: RATE, dest: m.dest, newId: () => 'x', name: 'n', decode: ((...a: unknown[]) => { decoded = true; return fakeDecode(fixture())(...(a as [never])) }) as typeof decodeToStereo })
    assert.equal(r.ok, false)
    assert.equal(r.ok === false && r.stale, true)
    assert.equal(decoded, false)
    assert.equal(m.got.bytes, null)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('a protected source (decrypted stream) and sealed destination: no file is written anywhere on disk', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spectral-render-'))
  const listing = (): string[] => fs.readdirSync(tmp)
  try {
    const bytes = Buffer.from('decrypted protected source bytes')
    const m = memDest()
    const r = await renderSpectralRepair({ recipe: recipeFor(sha(bytes)), media: { input: async () => ({ stream: Readable.from([bytes]) }), sourceChannels: 2 }, bin: 'ffmpeg', sampleRate: RATE, dest: m.dest, newId: () => 'prot', name: 'P', decode: fakeDecode(fixture()) })
    assert.ok(r.ok)
    assert.ok(m.got.bytes, 'the bytes went to the sealed destination sink only')
    assert.ok(r.ok && r.source.ref.endsWith('.mmenc'))
    assert.deepEqual(listing(), [], 'no temp file was created')
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('a failed write aborts the sink and reports the error', async () => {
  const bytes = Buffer.from('x')
  let aborted = false
  const dest: DerivedDest = { open: async () => ({ ref: 'r', sink: { write: async () => { throw new Error('disk full') }, commit: async () => undefined, abort: async () => { aborted = true } } }) }
  const r = await renderSpectralRepair({ recipe: recipeFor(sha(bytes)), media: { input: async () => ({ stream: Readable.from([bytes]) }), sourceChannels: 2 }, bin: 'ffmpeg', sampleRate: RATE, dest, newId: () => 'a', name: 'n', decode: fakeDecode(fixture()) })
  assert.equal(r.ok, false)
  assert.equal(aborted, true)
})

test('the project command swaps the clip, keeps the recipe on the new source and leaves the old source', () => {
  const base = emptyMusicSection()
  const rate = base.sampleRate
  const len = rate * 2
  let s = base
  const src = { id: 'src-old', ref: 'C:/a.wav', name: 'a', duration: 2, channels: 2, sampleRate: rate }
  for (const c of [{ op: 'addTrack', id: 't1', name: 'T' }, { op: 'addClip', trackId: 't1', source: src, clip: { id: 'c1', media: { kind: 'music', id: 'src-old' }, sourceStart: 0, length: len, start: 0, anchor: 'absolute', gainDb: -3 } }] as const) {
    const r = applyMusicCommand(s, c as never)
    assert.ok(r.ok, JSON.stringify(r))
    s = (r as { section: typeof s }).section
  }
  const rec = { ...recipeFor('a'.repeat(64)), regions: [{ id: 'r1', t0: 0, t1: len, f0: 80, f1: 120, mode: 'attenuate' as const, amountDb: 48 }] }
  const withRecipe = applyMusicCommand(s, { op: 'setSpectral', spectral: { recipes: [rec] } } as never)
  assert.ok(withRecipe.ok, JSON.stringify(withRecipe))
  s = (withRecipe as { section: typeof s }).section
  const made = { source: { id: 'src-new', ref: 'C:/b.wav', name: 'b', duration: 2, channels: 2, sampleRate: rate }, clipId: 'c2' }
  const cmd = spectralRenderCommands(s, 't1', 'c1', made)
  assert.ok(!('reason' in cmd), JSON.stringify(cmd))
  const done = applyMusicCommand(s, cmd as never)
  assert.ok(done.ok, JSON.stringify(done))
  const out = (done as { section: typeof s }).section
  const clips = out.tracks.find((t) => t.id === 't1')!.clips!
  assert.deepEqual(clips.map((c) => c.id), ['c2'])
  assert.equal(clips[0]!.media.id, 'src-new')
  assert.equal(clips[0]!.gainDb, -3)
  assert.equal(out.spectral, undefined, 'the recipe left the clip')
  const sources = out.sources ?? []
  assert.ok(sources.some((x) => x.id === 'src-old'), 'the original source stays')
  assert.equal((sources.find((x) => x.id === 'src-new') as { spectralRepair?: { sourceHash: string } }).spectralRepair?.sourceHash, 'a'.repeat(64))
  assert.ok('reason' in spectralRenderCommands(s, 't1', 'c1', made) === false)
  assert.ok('reason' in spectralRenderCommands(base, 't1', 'c1', made))
})
