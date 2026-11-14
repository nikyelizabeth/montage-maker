// R12b: the render job's export rate / mono path. A fake engine serves float frames in several pulls; the file must carry the chosen
// rate, channel count and bit depth with the right length, the engine must be asked for float without dither, and a plain render
// (project rate, stereo) must still ask the engine for the final format directly.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioRenderJobs, plainSink } from '../src/main/audioRender'
import type { AudioService } from '../src/main/audioService'
import { renderOutput, validateRenderRequest, type RenderRequest } from '../src/shared/audioRender'
import { DEFAULT_MIX_CHOICES, goalCapabilities, mixRenderRequest, mixSummary, recognizeAudioGoal } from '../src/shared/exportGoals'

function svc(seen: Record<string, unknown>[]): AudioService {
  let total = 0
  let sent = 0
  let depth = 16
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: Record<string, unknown>) => {
      if (r['type'] === 'renderOffline') {
        seen.push(r)
        total = r['lengthSamples'] as number
        depth = r['bitDepth'] as number
        sent = 0
        return { ok: true, result: { channels: 2, bitDepth: depth, totalFrames: total } }
      }
      if (r['type'] === 'renderPull') {
        const n = Math.min(1000, total - sent)
        const buf = Buffer.alloc(n * 2 * (depth / 8))
        for (let i = 0; i < n; i++) {
          const v = 0.5 * Math.sin((2 * Math.PI * 1000 * (sent + i)) / 48000)
          if (depth === 32) {
            buf.writeFloatLE(v, i * 8)
            buf.writeFloatLE(-v, i * 8 + 4)
          }
        }
        sent += n
        return { ok: true, result: { frames: n, data: buf.toString('base64'), done: sent >= total, peak: 0.5, floatHash: 'h' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}

const base = { title: 't', sampleRate: 48000, startSample: 0, lengthSamples: 4800, prepare: async () => ({ ok: true, missing: [], failed: [] }) }
const range = { kind: 'all' as const, tailSeconds: 0 }

test('request validation: export rates, mono, MP3 rate limit', () => {
  assert.ok(validateRenderRequest({ range, bitDepth: 24, dither: 'tpdf', sampleRate: 44100, channels: 'mono' }).ok)
  assert.equal(validateRenderRequest({ range, bitDepth: 24, dither: 'none', sampleRate: 22050 }).ok, false)
  assert.equal(validateRenderRequest({ range, bitDepth: 24, dither: 'none', channels: 'quad' }).ok, false)
  const mp3 = validateRenderRequest({ range, bitDepth: 16, dither: 'none', container: 'mp3', sampleRate: 96000 })
  assert.equal(mp3.ok, false)
  const st = validateRenderRequest({ range, bitDepth: 16, dither: 'none', channels: 'stereo' })
  assert.ok(st.ok && !('channels' in st.value), 'stereo is the default and is not stored')
  assert.deepEqual(renderOutput({}, 48000, 4800), { rate: 48000, channels: 2, frames: 4800, convert: false })
  assert.deepEqual(renderOutput({ sampleRate: 44100, channels: 'mono' }, 48000, 4800), { rate: 44100, channels: 1, frames: 4410, convert: true })
})

test('dialog choices: default sends no new fields; rate/mono are sent, summarised, and never read as a goal', () => {
  assert.deepEqual(mixRenderRequest(DEFAULT_MIX_CHOICES), { range, bitDepth: 24, dither: 'none' })
  const c = { ...DEFAULT_MIX_CHOICES, rate: 44100 as const, mono: true }
  const rq = mixRenderRequest(c)
  assert.deepEqual(rq, { range, bitDepth: 24, dither: 'none', sampleRate: 44100, channels: 'mono' })
  assert.ok(validateRenderRequest(rq).ok)
  assert.match(mixSummary(c), /^WAV 24-bit 44\.1 kHz mono · /)
  const caps = goalCapabilities([], false, { audioRender: true })
  assert.ok(recognizeAudioGoal(DEFAULT_MIX_CHOICES, 'music', caps))
  assert.equal(recognizeAudioGoal(c, 'music', caps), null)
})

const wavInfo =(b: Buffer): { channels: number; rate: number; bits: number; data: number } => ({ channels: b.readUInt16LE(22), rate: b.readUInt32LE(24), bits: b.readUInt16LE(34), data: b.readUInt32LE(40) })

test('WAV bit-depth x sample-rate x channels matrix: header and length match, engine asked for float without dither', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-srcjob-'))
  try {
    for (const bitDepth of [16, 24, 32] as const) {
      for (const sampleRate of [undefined, 44100, 96000] as const) {
        for (const mono of [false, true]) {
          const seen: Record<string, unknown>[] = []
          const jobs = new AudioRenderJobs(svc(seen))
          const file = path.join(dir, `r-${bitDepth}-${sampleRate ?? 'p'}-${mono ? 'm' : 's'}.wav`)
          const request: RenderRequest = { range, bitDepth, dither: bitDepth === 32 ? 'none' : 'tpdf', ...(sampleRate ? { sampleRate } : {}), ...(mono ? { channels: 'mono' as const } : {}) }
          const r = jobs.add({ ...base, file, request, openSink: () => plainSink(file) })
          assert.ok(r.ok, JSON.stringify(r))
          await jobs.idle()
          const label = `${bitDepth}/${sampleRate ?? 'project'}/${mono ? 'mono' : 'stereo'}`
          const convert = mono || sampleRate !== undefined
          assert.equal(seen[0]!['bitDepth'], convert ? 32 : bitDepth, label)
          assert.equal(seen[0]!['dither'], convert ? 'none' : request.dither, label)
          assert.equal(seen[0]!['sampleRate'], 48000, 'the engine always renders at the project rate')
          const b = await readFile(file)
          const w = wavInfo(b)
          const shape = renderOutput(request, 48000, 4800)
          assert.deepEqual([w.channels, w.rate, w.bits], [shape.channels, shape.rate, bitDepth], label)
          // 32-bit float adds an 18-byte fmt + fact chunk; read the data size from the end of the header instead.
          const dataSize = bitDepth === 32 ? b.readUInt32LE(b.indexOf('data', 0, 'latin1') + 4) : w.data
          assert.equal(dataSize, shape.frames * shape.channels * (bitDepth / 8), label)
          assert.equal(b.length - dataSize > 0 && b.length - dataSize <= 60, true, `${label}: file = header + data`)
          const result = jobs.result(r.id)
          assert.equal(result?.frames, shape.frames, label)
        }
      }
    }
    // Mono of L and -L cancels to (dithered) silence: proves the fold-down really ran in the job.
    const seen: Record<string, unknown>[] = []
    const jobs = new AudioRenderJobs(svc(seen))
    const file = path.join(dir, 'cancel.wav')
    assert.ok(jobs.add({ ...base, file, request: { range, bitDepth: 16, dither: 'none', channels: 'mono' }, openSink: () => plainSink(file) }).ok)
    await jobs.idle()
    const data = (await readFile(file)).subarray(44)
    for (let i = 0; i < data.length; i += 2) assert.equal(data.readInt16LE(i), 0)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
