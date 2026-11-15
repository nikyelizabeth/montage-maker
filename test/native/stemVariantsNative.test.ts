// R12b-stems-midi: REAL native service null/hash test for multi-format stems. The two-track section of audioStemsNative is rendered as
// stems with an extra FLAC 24 format in ONE batch (renderFormatRequests + planStemVariants, as audio:render:start builds it). Each
// stem's FLAC decodes bit-exact to its WAV, both formats report the same engine float hash, and the FLAC stems sum to the WAV mix
// within 1 LSB. Run with `npm run test:native` after `npm run build:native`. Skipped when the binary is missing.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { encodingSink } from '../../src/main/audioEncode'
import { AudioRenderJobs, plainSink, type MediaPrep, type RenderJobParams } from '../../src/main/audioRender'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { FFMPEG } from '../../src/main/ffmpeg'
import { sectionToGraph, mediaKey } from '../../src/shared/audioPlayback'
import { stemSection, type RenderRequest } from '../../src/shared/audioRender'
import { encodeClipChunk } from '../../src/shared/audioStream'
import { emptyMusicSection, type MusicSection } from '../../src/shared/music/model'
import { planStemVariants } from '../../src/shared/stemVariants'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const SR = 48000
const N = 20000
const f = Math.fround

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
}

async function load(svc: AudioService, handle: number, pcm: Float32Array) {
  const frames = pcm.length / 2
  await req(svc, { type: 'loadClip', handle, sampleRate: SR, frames })
  for (let off = 0; off < frames; off += 4096) {
    const n = Math.min(4096, frames - off)
    assert.equal(svc.sendBinary(encodeClipChunk(handle, off, pcm.subarray(off * 2, (off + n) * 2))), true)
  }
  await req(svc, { type: 'endClip', handle, frames })
}

function tone(freq: number, amp: number): Float32Array {
  const a = new Float32Array(N * 2)
  for (let i = 0; i < N; i++) {
    a[2 * i] = f(Math.sin((i * freq * 2 * Math.PI) / SR) * amp + 0.0007)
    a[2 * i + 1] = f(Math.sin((i * freq * 1.5 * Math.PI) / SR) * amp * 0.9 - 0.0003)
  }
  return a
}

const s24 = (b: Buffer): Int32Array => {
  const out = new Int32Array(b.length / 3)
  for (let i = 0; i < out.length; i++) out[i] = b.readIntLE(i * 3, 3)
  return out
}
function wavData(file: string): Buffer {
  const b = fs.readFileSync(file)
  for (let p = 12; p + 8 <= b.length; p += 8 + b.readUInt32LE(p + 4)) if (b.toString('latin1', p, p + 4) === 'data') return b.subarray(p + 8, p + 8 + b.readUInt32LE(p + 4))
  throw new Error('no data chunk')
}
const flacData = (file: string): Buffer => execFileSync(FFMPEG, ['-v', 'error', '-i', file, '-f', 's24le', '-'], { maxBuffer: 64e6 })

const track = (id: string, name: string, media: string): never =>
  ({ id, type: 'audio', name, gainDb: -3, pan: id === 'a' ? -0.4 : 0.5, mute: false, solo: false, clips: [{ id: `c-${id}`, media: { kind: 'music', id: media }, sourceStart: 0, length: N, start: 0, anchor: 'time', gainDb: 0, fadeIn: 0, fadeOut: 0 }] }) as never

test('multi-format stems: FLAC equals WAV bit for bit, same float hash, FLAC stems sum to the mix within 1 LSB', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-stem-variants-'))
  try {
    assert.equal(await svc.ensureStarted(), true)
    await load(svc, 1, tone(440, 0.4))
    await load(svc, 2, tone(660, 0.3))
    const section: MusicSection = emptyMusicSection(SR)
    section.tracks = [track('a', 'Low', 'm1'), track('b', 'High', 'm2')]
    const handles: Record<string, number> = { [mediaKey({ kind: 'music', id: 'm1' })]: 1, [mediaKey({ kind: 'music', id: 'm2' })]: 2 }
    const request: RenderRequest = { range: { kind: 'selection', start: 0, end: N }, bitDepth: 24, dither: 'none', stems: { mode: 'tracks', master: true }, variants: [{ container: 'flac', bitDepth: 24 }] }
    const plan = planStemVariants(section, 'Mix', request, { mode: 'tracks', includeMaster: true })
    assert.deepEqual(plan.map((p) => p.file), ['Mix - 00 Master.wav', 'Mix - 01 Low.wav', 'Mix - 02 High.wav', 'Mix - 00 Master.flac', 'Mix - 01 Low.flac', 'Mix - 02 High.flac'])
    const ok = async (): Promise<MediaPrep> => ({ ok: true, missing: [], failed: [] })
    const items: RenderJobParams[] = plan.map((it) => {
      const g = sectionToGraph(stemSection(section, it.stem.trackIds), (k) => handles[k])
      assert.ok(g.ok, g.ok ? '' : g.error)
      const file = path.join(dir, it.file)
      return {
        title: it.file, file, sampleRate: SR, startSample: 0, lengthSamples: N, request: it.request,
        prepare: async () => { await req(svc, { type: 'setGraph', graph: g.value }); return ok() },
        openSink: async () => (it.request.container === 'flac' ? encodingSink(await plainSink(file), { container: 'flac', bitDepth: 24 }) : plainSink(file))
      }
    })
    const jobs = new AudioRenderJobs(svc)
    const b = jobs.addBatch(items)
    assert.ok(b.ok, b.ok ? '' : b.error)
    await jobs.idle()
    const ids = (b as { ids: string[] }).ids
    for (const id of ids) { const j = jobs.list().find((x) => x.id === id)!; assert.equal(j.status, 'done', j.error ?? '') }
    const hash = ids.map((id) => jobs.result(id)!.floatHash)
    for (let i = 0; i < 3; i++) {
      assert.equal(hash[i + 3], hash[i], `${plan[i]!.stem.name}: FLAC and WAV come from the same engine samples`)
      assert.equal(Buffer.compare(flacData(path.join(dir, plan[i + 3]!.file)), wavData(path.join(dir, plan[i]!.file))), 0, `${plan[i]!.stem.name}: FLAC decodes bit-exact to the WAV`)
    }
    assert.notEqual(hash[1], hash[2], 'the two stems differ')
    const mix = s24(wavData(path.join(dir, plan[0]!.file)))
    const low = s24(flacData(path.join(dir, plan[4]!.file)))
    const high = s24(flacData(path.join(dir, plan[5]!.file)))
    assert.equal(mix.length, N * 2)
    let max = 0, peak = 0
    for (let i = 0; i < mix.length; i++) {
      peak = Math.max(peak, Math.abs(mix[i]!))
      max = Math.max(max, Math.abs(low[i]! + high[i]! - mix[i]!))
    }
    assert.ok(peak > 100000, 'the mix is not silent')
    console.log(`multi-format stems: 6 files in one batch; max |sum(FLAC stems) - WAV mix| = ${max} LSB (24-bit), mix peak ${peak}; hashes ${hash.join(' ')}`)
    assert.ok(max <= 1, `FLAC stems sum differs from the mix by ${max} LSB`)
    assert.deepEqual(fs.readdirSync(dir).sort(), plan.map((p) => p.file).sort(), 'no part files left')
  } finally {
    await svc.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
