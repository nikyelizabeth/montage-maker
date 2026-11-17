import assert from 'node:assert/strict'
import test from 'node:test'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { wavHeader, wavInfoChunk, type RenderBitDepth } from '../src/shared/audioRender'
import {
  LAYOUT_CHUNK_ID, MAX_RF64_DATA_BYTES, exportWavHeader, exportWavSizeProblem, layoutChunk, needsRf64, parseLayoutChunk, reorderInterleaved, wavChannelPlan, wavChannelPlanFor
} from '../src/shared/channelMask'
import { getStandardLayout } from '../src/shared/music/channelLayout'
import type { BusFormatId } from '../src/shared/music/busFormat'
import { AudioRenderJobs, plainSink, type RenderJobParams } from '../src/main/audioRender'
import type { AudioService } from '../src/main/audioService'
import { FFMPEG, FFPROBE } from '../src/main/ffmpeg'

const run = promisify(execFile)
const range = { kind: 'all', tailSeconds: 0 } as const

test('channel masks and file order per layout', () => {
  const cases: [BusFormatId, number, number[]][] = [
    ['mono', 0x4, [0]],
    ['2.0', 0x3, [0, 1]],
    ['lcr', 0x7, [0, 1, 2]],
    ['5.1', 0x60f, [0, 1, 2, 3, 4, 5]],
    // back pair (Lrs Rrs, bits 0x10/0x20) before the side pair (Lss Rss, 0x200/0x400)
    ['7.1', 0x63f, [0, 1, 2, 3, 6, 7, 4, 5]],
    ['7.1.4', 0x2d63f, [0, 1, 2, 3, 6, 7, 4, 5, 8, 9, 10, 11]]
  ]
  for (const [id, mask, order] of cases) {
    const n = order.length
    const p = wavChannelPlanFor(n, id)
    assert.equal(p.mask, mask, id)
    assert.deepEqual(p.order, order, id)
    assert.equal(p.layout, id === 'mono' ? 'mono' : id, id)
  }
  assert.deepEqual(wavChannelPlanFor(8, '7.1').channels, ['L', 'R', 'C', 'LFE', 'Lrs', 'Rrs', 'Lss', 'Rss'])
  assert.equal(wavChannelPlan(getStandardLayout('5.1.2')!).mask, 0x560f)
  // A role with no speaker position (wide, top middle): mask 0, own order, every channel named in the layout chunk.
  const wide = wavChannelPlan(getStandardLayout('9.1.4')!)
  assert.equal(wide.mask, 0)
  assert.deepEqual(wide.order, wide.order.map((_, i) => i))
  assert.equal(wide.channels[8], 'Lw')
  // Count without a matching master format: discrete, mask 0.
  const d = wavChannelPlanFor(6, '7.1')
  assert.deepEqual([d.layout, d.mask, d.channels[5]], ['discrete-6', 0, 'D5'])
  assert.deepEqual(wavChannelPlanFor(6).channels, ['D0', 'D1', 'D2', 'D3', 'D4', 'D5'])
  for (const bad of [0, 65, 1.5]) assert.throws(() => wavChannelPlanFor(bad))
})

test('mono and stereo exports keep the classic header byte for byte', () => {
  const info = wavInfoChunk('Song', { artist: 'A' })
  for (const depth of [16, 24, 32] as const) {
    assert.deepEqual(exportWavHeader(wavChannelPlanFor(2), 48000, depth, 4800, info), wavHeader(2, 48000, depth, 4800, info))
    assert.deepEqual(exportWavHeader(wavChannelPlanFor(1), 44100, depth, 10), wavHeader(1, 44100, depth, 10))
  }
})

test('interleaved reorder moves whole samples; identity returns the same buffer', () => {
  const b = Uint8Array.from([0, 0, 1, 1, 2, 2, 10, 10, 11, 11, 12, 12]) // 2 frames, 3 channels, 2 bytes
  assert.deepEqual(Array.from(reorderInterleaved(b, [2, 0, 1], 2)), [2, 2, 0, 0, 1, 1, 12, 12, 10, 10, 11, 11])
  assert.equal(reorderInterleaved(b, [0, 1, 2], 2), b)
  assert.throws(() => reorderInterleaved(b.subarray(0, 5), [1, 0, 2], 2))
})

test('extensible header: fmt fields, fact, INFO and layout chunk before data, sizes consistent', () => {
  const plan = wavChannelPlanFor(8, '7.1')
  const info = wavInfoChunk('T', undefined)!
  for (const depth of [16, 24, 32] as const) {
    const h = Buffer.from(exportWavHeader(plan, 48000, depth, 100, info))
    const data = 100 * 8 * (depth / 8)
    assert.equal(h.toString('latin1', 0, 4), 'RIFF')
    assert.equal(h.readUInt32LE(4), h.length - 8 + data)
    assert.equal(h.toString('latin1', 12, 16), 'fmt ')
    assert.equal(h.readUInt32LE(16), 40)
    assert.equal(h.readUInt16LE(20), 0xfffe)
    assert.equal(h.readUInt16LE(22), 8)
    assert.equal(h.readUInt16LE(32), 8 * (depth / 8))
    assert.equal(h.readUInt16LE(36), 22)
    assert.equal(h.readUInt16LE(38), depth)
    assert.equal(h.readUInt32LE(40), 0x63f)
    assert.equal(h.readUInt32LE(44), depth === 32 ? 3 : 1)
    assert.equal(h.subarray(48, 60).toString('hex'), '00001000800000aa00389b71', 'sub-format GUID tail')
    assert.equal(h.toString('latin1', 60, 64), 'fact')
    assert.equal(h.readUInt32LE(68), 100)
    assert.ok(h.includes(Buffer.from(info)))
    const at = h.indexOf(LAYOUT_CHUNK_ID)
    const meta = parseLayoutChunk(h.subarray(at + 8, at + 8 + h.readUInt32LE(at + 4)))
    assert.deepEqual(meta, { version: 1, layout: '7.1', mask: 0x63f, channels: ['L', 'R', 'C', 'LFE', 'Lrs', 'Rrs', 'Lss', 'Rss'] })
    assert.equal(h.toString('latin1', h.length - 8, h.length - 4), 'data')
    assert.equal(h.readUInt32LE(h.length - 4), data)
    assert.ok(h.length < 4096, 'stays inside the margin the 4 GB check keeps')
  }
})

test('RF64 past 4 GB: ds64 holds the 64-bit sizes, 32-bit fields are 0xFFFFFFFF', () => {
  const frames = 4 * 3600 * 48000 // four hours: 7.1 32-bit float is about 44 GB, stereo about 5.5 GB
  assert.equal(needsRf64(frames, 8, 32), true)
  assert.equal(needsRf64(48000, 8, 32), false)
  assert.equal(exportWavSizeProblem(frames, 8, 32), null)
  assert.match(String(exportWavSizeProblem(MAX_RF64_DATA_BYTES / 4 + 1, 1, 32)), /longer than a WAV file/)
  const h = Buffer.from(exportWavHeader(wavChannelPlanFor(8, '7.1'), 48000, 32, frames))
  const data = frames * 8 * 4
  assert.equal(h.toString('latin1', 0, 4), 'RF64')
  assert.equal(h.readUInt32LE(4), 0xffffffff)
  assert.equal(h.toString('latin1', 12, 16), 'ds64')
  assert.equal(h.readUInt32LE(16), 28)
  assert.equal(Number(h.readBigUInt64LE(20)), h.length - 8 + data)
  assert.equal(Number(h.readBigUInt64LE(28)), data)
  assert.equal(Number(h.readBigUInt64LE(36)), frames)
  assert.equal(h.readUInt32LE(h.length - 4), 0xffffffff)
  // Stereo past 4 GB also becomes RF64 (extensible, mask 0x3).
  const s = Buffer.from(exportWavHeader(wavChannelPlanFor(2), 48000, 32, frames))
  assert.equal(s.toString('latin1', 0, 4), 'RF64')
})

test('layout chunk: object fields are reserved; unknown keys are ignored, foreign or bad chunks refused', () => {
  const plan = wavChannelPlanFor(6, '5.1')
  const c = layoutChunk(plan)
  assert.equal(c.length % 2, 0)
  const json = JSON.parse(Buffer.from(c.subarray(8, 8 + new DataView(c.buffer).getUint32(4, true))).toString('utf8')) as Record<string, unknown>
  assert.equal('objects' in json, false, 'object fields are never written')
  const enc = (o: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(o))
  const base = { schema: 'montage-mirage.channel-layout', version: 1, layout: '5.1', mask: 0x60f, channels: ['L', 'R', 'C', 'LFE', 'Ls', 'Rs'] }
  const want = { version: 1, layout: '5.1', mask: 0x60f, channels: base.channels }
  assert.deepEqual(parseLayoutChunk(enc({ ...base, objects: [{ id: 1, position: [0, 0, 0] }], future: { x: 1 } })), want)
  assert.deepEqual(parseLayoutChunk(enc({ ...base, version: 2, objects: 'anything' })), { ...want, version: 2 })
  for (const bad of [{ ...base, schema: 'other' }, { ...base, version: 0 }, { ...base, channels: ['L', 'X'] }, { ...base, channels: [] }, { ...base, mask: -1 }, { ...base, layout: '' }, [base], null]) {
    assert.equal(parseLayoutChunk(enc(bad)), null, JSON.stringify(bad))
  }
  assert.equal(parseLayoutChunk(Uint8Array.from([0xff, 0xfe])), null)
})

/** Interleaved frames where render channel c holds the constant (c + 1) / 16. */
function dcFrames(frames: number, channels: number, depth: RenderBitDepth): Buffer {
  const bps = depth / 8
  const b = Buffer.alloc(frames * channels * bps)
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const v = (c + 1) / 16
      const at = (i * channels + c) * bps
      if (depth === 32) b.writeFloatLE(v, at)
      else if (depth === 24) b.writeIntLE(Math.round(v * 0x7fffff), at, 3)
      else b.writeInt16LE(Math.round(v * 0x7fff), at)
    }
  }
  return b
}

async function probeLayout(file: string): Promise<{ codec: string; channels: number; layout: string; duration: number }> {
  const { stdout } = await run(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_name,channels,channel_layout:format=duration', '-of', 'json', file])
  const j = JSON.parse(stdout) as { streams: { codec_name: string; channels: number; channel_layout?: string }[]; format: { duration: string } }
  return { codec: j.streams[0]!.codec_name, channels: j.streams[0]!.channels, layout: j.streams[0]!.channel_layout ?? '', duration: Number(j.format.duration) }
}

/** The value FFmpeg decodes for the named speaker channel (first sample, float). */
async function speakerValue(file: string, name: string): Promise<number> {
  const { stdout } = await run(FFMPEG, ['-v', 'error', '-i', file, '-af', `pan=mono|c0=${name}`, '-frames:a', '1', '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 1 << 24 })
  return (stdout as Buffer).readFloatLE(0)
}

/** Render channel index of each FFmpeg speaker name in our layouts' channel order. */
const SPEAKER_OF: Record<string, Record<string, number>> = {
  '5.1': { FL: 0, FR: 1, FC: 2, LFE: 3, SL: 4, SR: 5 },
  '7.1': { FL: 0, FR: 1, FC: 2, LFE: 3, SL: 4, SR: 5, BL: 6, BR: 7 },
  '7.1.4': { FL: 0, FR: 1, FC: 2, LFE: 3, SL: 4, SR: 5, BL: 6, BR: 7, TFL: 8, TFR: 9, TBL: 10, TBR: 11 }
}

test('fixtures: FFmpeg reads each layout and finds every speaker where the render put it (RIFF and RF64)', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-multich-'))
  try {
    const fixtures: { id: BusFormatId; n: number; depth: RenderBitDepth; rf64: boolean; codec: string; want: string }[] = [
      { id: '5.1', n: 6, depth: 24, rf64: false, codec: 'pcm_s24le', want: '5.1(side)' },
      { id: '7.1', n: 8, depth: 16, rf64: false, codec: 'pcm_s16le', want: '7.1' },
      { id: '7.1.4', n: 12, depth: 32, rf64: false, codec: 'pcm_f32le', want: '7.1.4' },
      { id: '7.1', n: 8, depth: 24, rf64: true, codec: 'pcm_s24le', want: '7.1' }
    ]
    for (const f of fixtures) {
      const plan = wavChannelPlanFor(f.n, f.id)
      const file = path.join(dir, `${f.id}-${f.depth}${f.rf64 ? '-rf64' : ''}.wav`)
      await writeFile(file, Buffer.concat([exportWavHeader(plan, 48000, f.depth, 4800, null, f.rf64), reorderInterleaved(dcFrames(4800, f.n, f.depth), plan.order, f.depth / 8)]))
      const where = path.basename(file)
      const info = await probeLayout(file)
      assert.equal(info.codec, f.codec, where)
      assert.equal(info.channels, f.n, where)
      // FFmpeg names the 5.1 side mask "5.1(side)" and older builds "5.1"; both are the mask 0x60F.
      assert.ok(info.layout === f.want || (f.id === '5.1' && info.layout === '5.1'), `${where}: ${info.layout}`)
      assert.ok(Math.abs(info.duration - 0.1) < 0.001, `${where} duration ${info.duration}`)
      for (const [name, ch] of Object.entries(SPEAKER_OF[f.id]!)) {
        const v = await speakerValue(file, name)
        assert.ok(Math.abs(v - (ch + 1) / 16) < 1e-3, `${where} ${name}: ${v}`)
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

/** Offline render stand-in answering with `channels` channels of DC (see dcFrames). */
function dcService(channels: number): AudioService {
  let total = 0
  let sent = 0
  let depth = 24
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: { type: string; lengthSamples?: number; bitDepth?: number }) => {
      if (r.type === 'renderOffline') {
        total = r.lengthSamples!
        sent = 0
        depth = r.bitDepth!
        return { ok: true, result: { channels, bitDepth: depth, totalFrames: total } }
      }
      if (r.type === 'renderPull') {
        const n = Math.min(1000, total - sent)
        sent += n
        return { ok: true, result: { frames: n, data: dcFrames(n, channels, depth as RenderBitDepth).toString('base64'), done: sent >= total, peak: channels / 16, floatHash: 'h' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}

test('render jobs: an 8-channel render of a 7.1 master is written as 7.1; stereo renders keep the classic header', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-multich-job-'))
  try {
    const wide = path.join(dir, 'wide.wav')
    const stereo = path.join(dir, 'stereo.wav')
    const params = (file: string, extra: Partial<RenderJobParams>): RenderJobParams => ({
      title: path.basename(file), file, request: { range, bitDepth: 24, dither: 'none', title: 'Song' }, sampleRate: 48000, startSample: 0, lengthSamples: 4800,
      prepare: async () => ({ ok: true, missing: [], failed: [] }), openSink: () => plainSink(file), ...extra
    })
    const a = new AudioRenderJobs(dcService(8))
    assert.ok(a.add(params(wide, { masterFormat: '7.1' })).ok)
    await a.idle()
    assert.deepEqual(a.list().map((j) => j.status), ['done'], JSON.stringify(a.list().map((j) => j.error)))
    const info = await probeLayout(wide)
    assert.deepEqual([info.channels, info.layout], [8, '7.1'])
    for (const [name, ch] of Object.entries(SPEAKER_OF['7.1']!)) assert.ok(Math.abs((await speakerValue(wide, name)) - (ch + 1) / 16) < 1e-3, name)
    const b = new AudioRenderJobs(dcService(2))
    assert.ok(b.add(params(stereo, {})).ok)
    await b.idle()
    const bytes = await readFile(stereo)
    const head = Buffer.from(wavHeader(2, 48000, 24, 4800, wavInfoChunk('Song', undefined)))
    assert.deepEqual(bytes.subarray(0, head.length), head)
    assert.equal(bytes.length, head.length + 4800 * 2 * 3)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
