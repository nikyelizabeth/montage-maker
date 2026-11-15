// R12b-stems-midi: multi-format batches of one mix or stems render (request `variants`, stemVariants.ts, Mix dialog "Also save as").
import assert from 'node:assert/strict'
import test from 'node:test'
import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { MAX_RENDER_VARIANTS, validateRenderRequest, type RenderRequest } from '../src/shared/audioRender'
import { formatLabel, formatSuffixes, mixVariantFiles, planStemVariants, renderFormatRequests } from '../src/shared/stemVariants'
import { DEFAULT_MIX_CHOICES, mixAlsoFormats, mixRenderRequest, mixSummary } from '../src/shared/exportGoals'
import { emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { encodingSink, isEncoded } from '../src/main/audioEncode'
import { AudioRenderJobs, plainSink, type RenderJobParams } from '../src/main/audioRender'
import type { AudioService } from '../src/main/audioService'
import { FFMPEG } from '../src/main/ffmpeg'

const run = promisify(execFile)
const range = { kind: 'all', tailSeconds: 0 } as const
const base = { range, bitDepth: 24, dither: 'none' } as const

test('request: extra formats are validated, never repeat the main format or each other, at most 3', () => {
  const ok = validateRenderRequest({ ...base, variants: [{ container: 'flac', bitDepth: 16, dither: 'tpdf' }, { container: 'mp3', bitDepth: 24, kbps: 320 }] })
  assert.ok(ok.ok, JSON.stringify(ok))
  assert.deepEqual((ok as { value: RenderRequest }).value.variants, [{ container: 'flac', bitDepth: 16, dither: 'tpdf' }, { container: 'mp3', bitDepth: 24, kbps: 320 }])
  assert.equal('variants' in (validateRenderRequest({ ...base, variants: [] }) as { value: object }).value, false, 'an empty list adds nothing')
  const refused: [unknown, string][] = [
    [[{ container: 'wav', bitDepth: 24 }], 'The same format is chosen twice.'],
    [[{ container: 'flac', bitDepth: 16 }, { container: 'flac', bitDepth: 16, dither: 'tpdf' }], 'The same format is chosen twice.'],
    [[{ container: 'mp3', bitDepth: 24 }, { container: 'mp3', bitDepth: 16, kbps: 192 }], 'The same format is chosen twice.'],
    [[{ container: 'wav', bitDepth: 16 }, { container: 'flac', bitDepth: 16 }, { container: 'aiff', bitDepth: 16 }, { container: 'mp3', bitDepth: 24 }], `Choose at most ${MAX_RENDER_VARIANTS} extra formats.`],
    [[{ container: 'flac', bitDepth: 32 }], 'FLAC is written as 16 or 24-bit; choose WAV for 32-bit float.'],
    [[{ container: 'wav', bitDepth: 32, dither: 'tpdf' }], 'dither does not apply to 32-bit float'],
    [[{ container: 'flac', bitDepth: 16, kbps: 320 }], 'unsupported MP3 bitrate'],
    [[{ container: 'ogg', bitDepth: 16 }], 'unsupported file format'],
    [[{ container: 'flac', bitDepth: 16, path: 'C:/x' }], 'bad extra format'],
    [['flac16'], 'bad extra format'],
    [{ container: 'flac', bitDepth: 16 }, `Choose at most ${MAX_RENDER_VARIANTS} extra formats.`]
  ]
  for (const [variants, error] of refused) assert.deepEqual(validateRenderRequest({ ...base, variants }), { ok: false, error }, JSON.stringify(variants))
  // MP3 has no rate above 48 kHz, as an extra format too.
  assert.deepEqual(validateRenderRequest({ ...base, sampleRate: 96000, variants: [{ container: 'mp3', bitDepth: 24 }] }), { ok: false, error: 'MP3 is written at 48 kHz or lower.' })
  assert.ok(validateRenderRequest({ ...base, sampleRate: 96000, variants: [{ container: 'flac', bitDepth: 24 }] }).ok)
})

test('format requests share range, tags, rate and channels; stems and variants are not passed on', () => {
  const r: RenderRequest = { ...base, title: 'Song', tags: { artist: 'A' }, sampleRate: 44100, channels: 'mono', stems: { mode: 'tracks' }, variants: [{ container: 'mp3', bitDepth: 24 }, { container: 'wav', bitDepth: 16, dither: 'tpdf' }] }
  const reqs = renderFormatRequests(r)
  assert.deepEqual(reqs, [
    { ...base, title: 'Song', tags: { artist: 'A' }, sampleRate: 44100, channels: 'mono' },
    { range, bitDepth: 24, dither: 'none', title: 'Song', tags: { artist: 'A' }, sampleRate: 44100, channels: 'mono', container: 'mp3', kbps: 192 },
    { range, bitDepth: 16, dither: 'tpdf', title: 'Song', tags: { artist: 'A' }, sampleRate: 44100, channels: 'mono' }
  ])
  for (const q of reqs) assert.ok(validateRenderRequest(q).ok, 'every job request is itself valid')
  assert.deepEqual(reqs.map(formatLabel), ['WAV 24-bit', 'MP3 192 kbps', 'WAV 16-bit'])
  // Only formats sharing an extension get the bracketed format; the main file keeps the chosen name.
  assert.deepEqual(formatSuffixes(reqs), ['', '', ' (16-bit)'])
  assert.deepEqual(mixVariantFiles('Song.final.wav', reqs), ['Song.final.wav', 'Song.final.mp3', 'Song.final (16-bit).wav'])
  const twoWav = renderFormatRequests({ ...base, container: 'flac', variants: [{ container: 'wav', bitDepth: 16 }, { container: 'wav', bitDepth: 32 }] })
  assert.deepEqual(mixVariantFiles('Mix.flac', twoWav), ['Mix.flac', 'Mix (16-bit).wav', 'Mix (32-bit float).wav'])
  assert.deepEqual(renderFormatRequests({ ...base }), [{ ...base }], 'no variants: one request, unchanged')
})

const audioTrack = (id: string, name: string): MusicSection['tracks'][number] =>
  ({ id, type: 'audio', name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: `c-${id}`, media: { kind: 'music', id }, sourceStart: 0, length: 100, start: 0, anchor: 'time', gainDb: 0, fadeIn: 0, fadeOut: 0 }] }) as never

test('stems in several formats: every stem once per format, unique names, master first', () => {
  const s = emptyMusicSection(48000)
  s.tracks = [audioTrack('a', 'Drums'), audioTrack('b', 'Bass')]
  const plan = planStemVariants(s, 'Mix', { ...base, variants: [{ container: 'flac', bitDepth: 24 }, { container: 'wav', bitDepth: 16 }] }, { mode: 'tracks', includeMaster: true })
  assert.deepEqual(plan.map((p) => p.file), [
    'Mix - 00 Master.wav', 'Mix - 01 Drums.wav', 'Mix - 02 Bass.wav',
    'Mix - 00 Master.flac', 'Mix - 01 Drums.flac', 'Mix - 02 Bass.flac',
    'Mix - 00 Master (16-bit).wav', 'Mix - 01 Drums (16-bit).wav', 'Mix - 02 Bass (16-bit).wav'
  ])
  assert.equal(new Set(plan.map((p) => p.file.toLowerCase())).size, plan.length)
  assert.deepEqual(plan.map((p) => p.stem.trackIds.join()), ['', 'a', 'b', '', 'a', 'b', '', 'a', 'b'])
  assert.deepEqual([...new Set(plan.map((p) => formatLabel(p.request)))], ['WAV 24-bit', 'FLAC 24-bit', 'WAV 16-bit'])
  assert.deepEqual(planStemVariants(s, 'Mix', base, { mode: 'tracks' }).map((p) => p.file), ['Mix - 01 Drums.wav', 'Mix - 02 Bass.wav'], 'no variants: the D17b names')
})

test('dialog choices: "Also save as" becomes variants (dither and MP3 quality shared); default request unchanged', () => {
  assert.equal('variants' in mixRenderRequest(DEFAULT_MIX_CHOICES), false)
  const c = { ...DEFAULT_MIX_CHOICES, container: 'wav' as const, bits: 24 as const, dither: true, kbps: 320, also: ['mp324', 'wav24', 'flac16', 'nope'] }
  assert.deepEqual(mixAlsoFormats(c), ['flac16', 'mp324'], 'main format and unknown keys drop out, Format list order')
  const r = mixRenderRequest(c)
  assert.deepEqual(r.variants, [{ container: 'flac', bitDepth: 16, dither: 'tpdf' }, { container: 'mp3', bitDepth: 24, kbps: 320 }])
  assert.ok(validateRenderRequest(r).ok)
  assert.equal(mixSummary(c), 'WAV 24-bit + FLAC 16-bit + MP3 320 kbps · whole song')
  assert.equal(mixSummary(DEFAULT_MIX_CHOICES), 'WAV 24-bit · whole song')
})

/** Offline render stand-in: a deterministic stereo tone at the requested depth; the float hash names the samples, not the depth. */
function toneService(): AudioService {
  let total = 0, sent = 0, depth = 24
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: { type: string; lengthSamples?: number; bitDepth?: number }) => {
      if (r.type === 'renderOffline') {
        total = r.lengthSamples!
        sent = 0
        depth = r.bitDepth!
        return { ok: true, result: { channels: 2, bitDepth: depth, totalFrames: total } }
      }
      if (r.type === 'renderPull') {
        const n = Math.min(4800, total - sent)
        const bps = depth / 8
        const b = Buffer.alloc(n * 2 * bps)
        for (let i = 0; i < n; i++) {
          for (let ch = 0; ch < 2; ch++) {
            const s = Math.sin((2 * Math.PI * (ch ? 660 : 440) * (sent + i)) / 48000) * 0.4
            const at = (i * 2 + ch) * bps
            if (depth === 32) b.writeFloatLE(s, at)
            else if (depth === 24) b.writeIntLE(Math.round(s * 0x7fffff), at, 3)
            else b.writeInt16LE(Math.round(s * 0x7fff), at)
          }
        }
        sent += n
        return { ok: true, result: { frames: n, data: b.toString('base64'), done: sent >= total, peak: 0.4, floatHash: 'tone-440-660' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}

const wavData = (b: Buffer): Buffer => {
  for (let p = 12; p + 8 <= b.length; p += 8 + b.readUInt32LE(p + 4)) if (b.toString('latin1', p, p + 4) === 'data') return b.subarray(p + 8, p + 8 + b.readUInt32LE(p + 4))
  throw new Error('no data chunk')
}

test('null test: one batch renders WAV 24 + FLAC 24 + FLAC 16; FLAC decodes bit-exact to the matching PCM, all share the float hash', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-variants-'))
  try {
    const request: RenderRequest = { ...base, title: 'Song', variants: [{ container: 'flac', bitDepth: 24 }, { container: 'flac', bitDepth: 16 }, { container: 'wav', bitDepth: 16 }] }
    assert.ok(validateRenderRequest(request).ok)
    const reqs = renderFormatRequests(request)
    const names = mixVariantFiles('Song.wav', reqs)
    assert.deepEqual(names, ['Song.wav', 'Song (24-bit).flac', 'Song (16-bit).flac', 'Song (16-bit).wav'])
    const jobs = new AudioRenderJobs(toneService())
    const items: RenderJobParams[] = reqs.map((r, i) => {
      const file = path.join(dir, names[i]!)
      const container = r.container ?? 'wav'
      return {
        title: formatLabel(r), file, request: r, sampleRate: 48000, startSample: 0, lengthSamples: 24000,
        prepare: async () => ({ ok: true, missing: [], failed: [] }),
        openSink: async () => {
          const inner = await plainSink(file)
          return isEncoded(container) ? encodingSink(inner, { container: container as 'flac', bitDepth: r.bitDepth, title: r.title }) : inner
        }
      }
    })
    const b = jobs.addBatch(items)
    assert.ok(b.ok, JSON.stringify(b))
    await jobs.idle()
    const list = jobs.list()
    assert.deepEqual(list.map((j) => j.status), ['done', 'done', 'done', 'done'], JSON.stringify(list.map((j) => j.error)))
    const hashes = (b as { ids: string[] }).ids.map((id) => jobs.result(id)!.floatHash)
    assert.deepEqual(new Set(hashes), new Set(['tone-440-660']), 'every format comes from the same engine samples')
    assert.deepEqual((await readdir(dir)).sort(), [...names].sort(), 'only the four files, no part files')
    const decode = async (file: string, fmt: 's24le' | 's16le'): Promise<Buffer> => (await run(FFMPEG, ['-v', 'error', '-i', file, '-f', fmt, '-'], { encoding: 'buffer', maxBuffer: 64e6 })).stdout as unknown as Buffer
    const wav24 = wavData(await readFile(path.join(dir, names[0]!)))
    const wav16 = wavData(await readFile(path.join(dir, names[3]!)))
    assert.equal(wav24.length, 24000 * 2 * 3)
    assert.ok(wav24.some((x) => x !== 0), 'not silent')
    assert.equal(Buffer.compare(await decode(path.join(dir, names[1]!), 's24le'), wav24), 0, 'FLAC 24 decodes to exactly the WAV 24 samples')
    assert.equal(Buffer.compare(await decode(path.join(dir, names[2]!), 's16le'), wav16), 0, 'FLAC 16 decodes to exactly the WAV 16 samples')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
