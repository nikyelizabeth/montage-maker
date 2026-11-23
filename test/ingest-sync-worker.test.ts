import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readWavMeta, runSync, defaultDeps, type SyncDeps } from '../src/main/ingest/syncWorker'
import { FPS } from '../src/shared/music/timebase'

const RATE = 8000

function wav(samples: Float32Array, opts: { bextSamples?: number; ixml?: string } = {}): Buffer {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2))
  const fmt = Buffer.alloc(16)
  fmt.writeUInt16LE(1, 0); fmt.writeUInt16LE(1, 2); fmt.writeUInt32LE(RATE, 4); fmt.writeUInt32LE(RATE * 2, 8); fmt.writeUInt16LE(2, 12); fmt.writeUInt16LE(16, 14)
  const chunk = (id: string, body: Buffer): Buffer => {
    const h = Buffer.alloc(8); h.write(id, 0, 'latin1'); h.writeUInt32LE(body.length, 4)
    return Buffer.concat([h, body, body.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)])
  }
  const parts = [chunk('fmt ', fmt)]
  if (opts.bextSamples !== undefined) { const b = Buffer.alloc(602); b.writeUInt32LE(opts.bextSamples % 4294967296, 338); b.writeUInt32LE(Math.floor(opts.bextSamples / 4294967296), 342); parts.push(chunk('bext', b)) }
  parts.push(chunk('data', data))
  if (opts.ixml) parts.push(chunk('iXML', Buffer.from(opts.ixml, 'utf8')))
  const body = Buffer.concat([Buffer.from('WAVE', 'latin1'), ...parts])
  const riff = Buffer.alloc(8); riff.write('RIFF', 0, 'latin1'); riff.writeUInt32LE(body.length, 4)
  return Buffer.concat([riff, body])
}

// Deterministic non-repetitive "speech-like" bursts.
function signal(sec: number, seed: number): Float32Array {
  const n = sec * RATE, out = new Float32Array(n)
  let s = seed
  const rnd = (): number => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
  let i = 0
  while (i < n) {
    const len = Math.floor((0.05 + rnd() * 0.3) * RATE), amp = rnd() < 0.3 ? 0.02 : 0.2 + rnd() * 0.7
    for (let k = 0; k < len && i < n; k++, i++) out[i] = (rnd() * 2 - 1) * amp
  }
  return out
}

const delayed = (x: Float32Array, sec: number): Float32Array => { const o = new Float32Array(x.length + sec * RATE); o.set(x, sec * RATE); return o }

test('readWavMeta reads bext time reference and iXML scene/take/tape', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-sync-'))
  try {
    const f = join(dir, 'a.wav')
    writeFileSync(f, wav(signal(1, 1), { bextSamples: 5_000_000_000, ixml: '<BWFXML><SCENE>12</SCENE><TAKE> 3 </TAKE><TAPE>A001</TAPE></BWFXML>' }))
    const m = await readWavMeta(f)
    assert.equal(m?.sampleRate, RATE)
    assert.equal(m?.bext?.timeReferenceSamples, 5_000_000_000)
    assert.deepEqual(m?.ixml, { scene: '12', take: '3', tape: 'A001' })
    writeFileSync(join(dir, 'x.wav'), Buffer.from('not a wav at all'))
    assert.equal(await readWavMeta(join(dir, 'x.wav')), null)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('runSync: timecode matched, waveform matched / ambiguous / missing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-sync-'))
  try {
    const cam = signal(20, 7)
    const camFile = join(dir, 'cam.wav'), recA = join(dir, 'recA.wav'), recB = join(dir, 'recB.wav'), repeat = join(dir, 'repeat.wav'), silent = join(dir, 'silent.wav')
    writeFileSync(camFile, wav(cam))
    writeFileSync(recA, wav(delayed(cam, 2)))        // recorder content is 2 s later than the camera's
    writeFileSync(recB, wav(signal(25, 99)))         // unrelated
    const beat = new Float32Array(20 * RATE)
    for (let t = 0; t < 20; t += 1) for (let k = 0; k < 400; k++) beat[t * RATE + k] = 0.8 * (k % 2 ? 1 : -1)
    writeFileSync(repeat, wav(beat)); writeFileSync(silent, wav(new Float32Array(20 * RATE)))
    const camDeps = (extra: object = {}): SyncDeps => ({ ...defaultDeps, probeVideo: async () => ({ durationSec: 20, ...extra }) })

    // waveform: one right recorder + one unrelated -> matched to the right one; recorder must start 2 s EARLIER (-2)
    const a = await runSync({ videos: [{ id: 'v1', file: camFile }], recorders: [{ id: 'r1', file: recA }, { id: 'r2', file: recB }] }, camDeps())
    assert.equal(a[0]!.status, 'matched'); assert.equal(a[0]!.method, 'waveform'); assert.equal(a[0]!.audioId, 'r1')
    assert.ok(Math.abs(a[0]!.offsetSec! + 2) < 0.1, `offset ${a[0]!.offsetSec}`)

    // repetitive click track: refuses to guess
    const b = await runSync({ videos: [{ id: 'v1', file: repeat }], recorders: [{ id: 'r1', file: repeat }] }, camDeps())
    assert.equal(b[0]!.status, 'ambiguous'); assert.equal(b[0]!.offsetSec, null)

    // silence / unreadable: missing or mismatch, never matched
    const c = await runSync({ videos: [{ id: 'v1', file: camFile }], recorders: [{ id: 'r1', file: join(dir, 'nope.wav') }] }, { ...camDeps(), decode: async () => null })
    assert.equal(c[0]!.status, 'missing')
    const d = await runSync({ videos: [{ id: 'v1', file: silent }], recorders: [{ id: 'r1', file: recA }] }, camDeps())
    assert.notEqual(d[0]!.status, 'matched')

    // timecode path via real readRecorder + injected camera TC; bwf-only recorder has no TC, so falls through to waveform
    const tcDeps: SyncDeps = { ...camDeps({ startTc: '10:00:00:00', fps: FPS['25'] }), readRecorder: async () => ({ durationSec: 60, startTc: '10:00:01:00', fps: FPS['25'] }) }
    const e = await runSync({ videos: [{ id: 'v1', file: camFile }], recorders: [{ id: 'r1', file: recA }] }, tcDeps)
    assert.equal(e[0]!.status, 'matched'); assert.equal(e[0]!.method, 'timecode'); assert.equal(e[0]!.offsetSec, 1)

    // two overlapping recorders with equal timecode and no reel: ambiguous
    const two: SyncDeps = { ...tcDeps, readRecorder: async () => ({ durationSec: 60, startTc: '10:00:00:00', fps: FPS['25'] }) }
    const f = await runSync({ videos: [{ id: 'v1', file: camFile }], recorders: [{ id: 'r1', file: recA }, { id: 'r2', file: recB }] }, two)
    assert.equal(f[0]!.status, 'ambiguous'); assert.equal(f[0]!.audioId, null)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('runSync: protected media never decodes audio (waveform refused)', async () => {
  const deps: SyncDeps = { probeVideo: async () => ({ durationSec: 5 }), readRecorder: async () => ({ durationSec: 5 }), decode: defaultDeps.decode }
  const r = await runSync({ videos: [{ id: 'v1', file: 'C:\\x\\clip.mmenc' }], recorders: [{ id: 'r1', file: 'C:\\x\\rec.wav' }] }, deps)
  assert.equal(r[0]!.status, 'missing')
})
