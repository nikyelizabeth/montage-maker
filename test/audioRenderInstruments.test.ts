import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { AudioRenderJobs, encryptedSink, plainSink } from '../src/main/audioRender'
import type { AudioService } from '../src/main/audioService'

// DAW-D8c 6c: the render job forwards the Main-built instrument score as renderOffline.instruments (test hooks only).
function svc(seen: Record<string, unknown>[]): AudioService {
  let total = 0
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: Record<string, unknown>) => {
      if (r['type'] === 'renderOffline') {
        seen.push(r)
        total = r['lengthSamples'] as number
        return { ok: true, result: { channels: 2, bitDepth: 16, totalFrames: total } }
      }
      if (r['type'] === 'renderPull') {
        const data = Buffer.alloc(total * 4).toString('base64')
        return { ok: true, result: { frames: total, data, done: true, peak: 0.5, floatHash: 'h' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}

const base = { title: 't', sampleRate: 48000, startSample: 0, lengthSamples: 100, request: { range: { kind: 'all' as const, tailSeconds: 0 }, bitDepth: 16 as const, dither: 'none' as const }, prepare: async () => ({ ok: true, missing: [], failed: [] }) }
const instruments = { tracks: [{ id: 'trk1', track: 1 }], score: [{ sample: 0, track: 1, eventId: 0, kind: 'noteOn' as const, channel: 0, number: 60, value: 100 }] }

test('render job forwards instruments only when given, and a protected destination holds no plaintext', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-rinst-'))
  try {
    const seen: Record<string, unknown>[] = []
    const jobs = new AudioRenderJobs(svc(seen))
    const plain = path.join(dir, 'a.wav')
    assert.ok(jobs.add({ ...base, file: plain, openSink: () => plainSink(plain) }).ok)
    await jobs.idle()
    const enc = path.join(dir, 'b.mmenc')
    const key = randomBytes(32)
    assert.ok(jobs.add({ ...base, file: enc, instruments, openSink: () => encryptedSink(enc, key, randomBytes(16)) }).ok)
    await jobs.idle()
    assert.equal(seen.length, 2)
    assert.equal('instruments' in seen[0]!, false)
    assert.deepEqual(seen[1]!['instruments'], instruments)
    assert.equal((await readFile(plain)).subarray(0, 4).toString('latin1'), 'RIFF')
    const raw = await readFile(enc)
    assert.equal(raw.subarray(0, 6).toString('latin1'), 'MMENC2')
    assert.equal(raw.includes(Buffer.from('RIFF')), false)
    assert.deepEqual((await readdir(dir)).sort(), ['a.wav', 'b.mmenc'], 'no .part leftovers')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
