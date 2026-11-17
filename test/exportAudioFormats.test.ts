import assert from 'node:assert/strict'
import test from 'node:test'
import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { aiffHeader, normalizeRenderTags, validateRenderRequest, wavHeader, wavInfoChunk, type RenderBitDepth, type RenderContainer, type RenderTags } from '../src/shared/audioRender'
import { DEFAULT_MIX_CHOICES, mixRenderRequest } from '../src/shared/exportGoals'
import { encodeArgs, encodingSink, isEncoded } from '../src/main/audioEncode'
import { AudioRenderJobs, plainSink, type RenderJobParams } from '../src/main/audioRender'
import type { AudioService } from '../src/main/audioService'
import { FFPROBE } from '../src/main/ffmpeg'

const run = promisify(execFile)
const range = { kind: 'all', tailSeconds: 0 } as const
const TAGS: RenderTags = { artist: 'Ana Müller', album: 'First Light', year: '2026', track: '7', genre: 'Ambient', isrc: 'GBABC2600001', comment: 'Mixed in Montage Mirage' }

test('tags: normalized from typed text, validated, refused when malformed', () => {
  assert.deepEqual(normalizeRenderTags({ artist: '  A  ', album: '', isrc: 'gb-abc-26-00001 ' }), { artist: 'A', isrc: 'GBABC2600001' })
  const ok = validateRenderRequest({ range, bitDepth: 24, dither: 'none', tags: TAGS })
  assert.ok(ok.ok)
  assert.deepEqual((ok as { value: { tags: unknown } }).value.tags, TAGS)
  for (const bad of [{ year: '26' }, { track: '0' }, { track: '1000' }, { isrc: 'GB-ABC-26-00001' }, { artist: 'a\nb' }, { artist: ' x' }, { comment: 'x'.repeat(251) }, { label: 'x' }, { artist: 3 }]) {
    assert.equal(validateRenderRequest({ range, bitDepth: 24, dither: 'none', tags: bad }).ok, false, JSON.stringify(bad))
  }
  assert.equal(validateRenderRequest({ range, bitDepth: 24, dither: 'none', tags: [] }).ok, false)
  // Empty tags add nothing to the request, so default choices still send the same request as before.
  assert.equal('tags' in mixRenderRequest(DEFAULT_MIX_CHOICES), false)
  assert.deepEqual(mixRenderRequest({ ...DEFAULT_MIX_CHOICES, tags: { artist: ' A ', year: '' } }).tags, { artist: 'A' })
})

test('WAV INFO chunk sits before data and keeps the header consistent; none without tags', () => {
  assert.equal(wavInfoChunk(undefined, {}), null)
  assert.deepEqual(wavHeader(2, 48000, 16, 10, null), wavHeader(2, 48000, 16, 10))
  const info = wavInfoChunk('Ti', { artist: 'Ana' })!
  assert.equal(Buffer.from(info).toString('latin1', 0, 4), 'LIST')
  assert.equal(info.length % 2, 0)
  for (const depth of [16, 32] as const) {
    const h = Buffer.from(wavHeader(2, 48000, depth, 10, info))
    assert.equal(h.readUInt32LE(4), h.length - 8 + 10 * 2 * (depth / 8), 'RIFF size covers the INFO chunk')
    assert.equal(h.toString('latin1', h.length - 8, h.length - 4), 'data')
    assert.ok(h.includes(info))
  }
  // Worst case (every field at its limit, 3-byte characters) still fits the 4 KB margin the WAV size check keeps.
  const long = 'é'.repeat(120)
  const worst = wavInfoChunk('€'.repeat(120), { artist: long, album: long, year: '2026', track: '999', genre: long, comment: '€'.repeat(250) })!
  assert.ok(worst.length + 58 < 4096, `${worst.length}`)
})

test('AIFF: AUTH and ANNO chunks; the formats without an AIFF chunk are not written', () => {
  const h = Buffer.from(aiffHeader(2, 44100, 16, 10, 'T', TAGS))
  for (const id of ['NAME', 'AUTH', 'ANNO']) assert.ok(h.includes(Buffer.from(id)), id)
  assert.equal(h.includes(Buffer.from('First Light')), false)
  assert.ok(h.includes(Buffer.from('Ana M?ller')), 'non-ASCII becomes ?')
  assert.equal(h.readUInt32BE(4), h.length - 8 + 40)
})

test('encoder arguments carry each tag once; ISRC uses the format key', () => {
  const flac = encodeArgs({ container: 'flac', bitDepth: 16, tags: TAGS }, 'private')
  assert.ok(flac.includes('ISRC=GBABC2600001') && flac.includes('date=2026') && flac.includes('track=7'))
  const mp3 = encodeArgs({ container: 'mp3', bitDepth: 24, tags: { isrc: 'GBABC2600001' } }, 'private')
  assert.ok(mp3.includes('TSRC=GBABC2600001'))
  assert.equal(encodeArgs({ container: 'flac', bitDepth: 16 }, 'private').filter((a) => a === '-metadata').length, 0)
})

/** Offline render service stand-in: answers with the requested depth and a 440 Hz stereo tone. */
function toneService(): AudioService {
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
        return { ok: true, result: { channels: 2, bitDepth: depth, totalFrames: total } }
      }
      if (r.type === 'renderPull') {
        const n = Math.min(4800, total - sent)
        const bps = depth / 8
        const b = Buffer.alloc(n * 2 * bps)
        for (let i = 0; i < n; i++) {
          const s = Math.sin((2 * Math.PI * 440 * (sent + i)) / 48000) * 0.4
          for (let ch = 0; ch < 2; ch++) {
            const at = (i * 2 + ch) * bps
            if (depth === 32) b.writeFloatLE(s, at)
            else if (depth === 24) b.writeIntLE(Math.round(s * 0x7fffff), at, 3)
            else b.writeInt16LE(Math.round(s * 0x7fff), at)
          }
        }
        sent += n
        return { ok: true, result: { frames: n, data: b.toString('base64'), done: sent >= total, peak: 0.4, floatHash: 'h' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}

async function probe(file: string): Promise<{ codec: string; rate: number; channels: number; duration: number; tags: Record<string, string> }> {
  const { stdout } = await run(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_name,sample_rate,channels:format=duration:format_tags', '-of', 'json', file])
  const j = JSON.parse(stdout) as { streams: { codec_name: string; sample_rate: string; channels: number }[]; format: { duration: string; tags?: Record<string, string> } }
  const tags: Record<string, string> = {}
  for (const [k, v] of Object.entries(j.format.tags ?? {})) tags[k.toLowerCase()] = v
  return { codec: j.streams[0]!.codec_name, rate: Number(j.streams[0]!.sample_rate), channels: j.streams[0]!.channels, duration: Number(j.format.duration), tags }
}

const MATRIX: { container: RenderContainer; bits: RenderBitDepth; codec: string; kbps?: number }[] = [
  { container: 'wav', bits: 16, codec: 'pcm_s16le' },
  { container: 'wav', bits: 24, codec: 'pcm_s24le' },
  { container: 'wav', bits: 32, codec: 'pcm_f32le' },
  { container: 'aiff', bits: 16, codec: 'pcm_s16be' },
  { container: 'aiff', bits: 24, codec: 'pcm_s24be' },
  { container: 'flac', bits: 16, codec: 'flac' },
  { container: 'flac', bits: 24, codec: 'flac' },
  { container: 'mp3', bits: 24, codec: 'mp3', kbps: 192 }
]

/** Tags each format is documented to keep (RENDER_TAG_KEYS doc); ffprobe's names. */
const EXPECTED: Record<RenderContainer, Record<string, string>> = {
  wav: { title: 'Song', artist: 'Ana Müller', album: 'First Light', date: '2026', track: '7', genre: 'Ambient', comment: 'Mixed in Montage Mirage' },
  aiff: { title: 'Song', author: 'Ana M?ller', comment: 'Mixed in Montage Mirage' },
  flac: { title: 'Song', artist: 'Ana Müller', album: 'First Light', date: '2026', track: '7', genre: 'Ambient', isrc: 'GBABC2600001', comment: 'Mixed in Montage Mirage' },
  mp3: { title: 'Song', artist: 'Ana Müller', album: 'First Light', date: '2026', track: '7', genre: 'Ambient', tsrc: 'GBABC2600001', comment: 'Mixed in Montage Mirage' }
}

test('format matrix: every container and depth exports through the render jobs with its metadata', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-formats-'))
  try {
    const jobs = new AudioRenderJobs(toneService())
    const files: string[] = []
    for (const m of MATRIX) {
      const ext = m.container
      const file = path.join(dir, `mix-${m.container}${m.bits}.${ext}`)
      files.push(file)
      const request = { range, bitDepth: m.bits, dither: 'none' as const, title: 'Song', tags: TAGS, ...(m.container !== 'wav' ? { container: m.container } : {}), ...(m.kbps ? { kbps: m.kbps } : {}) }
      const p: RenderJobParams = {
        title: path.basename(file), file, request, sampleRate: 48000, startSample: 0, lengthSamples: 48000,
        prepare: async () => ({ ok: true, missing: [], failed: [] }),
        openSink: async () => {
          const inner = await plainSink(file)
          return isEncoded(m.container) ? encodingSink(inner, { container: m.container as 'flac' | 'mp3', bitDepth: m.bits, kbps: m.kbps, title: request.title, tags: request.tags }) : inner
        }
      }
      const r = jobs.add(p)
      assert.ok(r.ok, JSON.stringify(r))
    }
    await jobs.idle()
    assert.deepEqual(jobs.list().map((j) => j.status), MATRIX.map(() => 'done'), JSON.stringify(jobs.list().map((j) => j.error)))
    for (const [i, m] of MATRIX.entries()) {
      const info = await probe(files[i]!)
      const where = `${m.container}${m.bits}`
      assert.equal(info.codec, m.codec, where)
      assert.equal(info.rate, 48000, where)
      assert.equal(info.channels, 2, where)
      assert.ok(Math.abs(info.duration - 1) < (m.container === 'mp3' ? 0.1 : 0.001), `${where} duration ${info.duration}`)
      for (const [k, v] of Object.entries(EXPECTED[m.container])) assert.equal(info.tags[k], v, `${where} tag ${k}: ${JSON.stringify(info.tags)}`)
      if (m.container === 'aiff') for (const k of ['album', 'date', 'genre', 'track']) assert.equal(info.tags[k], undefined, `${where} has no ${k}`)
      // Never a software, encoder or date string the user did not type.
      for (const k of Object.keys(info.tags)) assert.ok(!/encoder|software|creation_time/.test(k), `${where} unexpected ${k}`)
    }
    assert.equal((await readdir(dir)).length, MATRIX.length, 'no part files left')
    const wav = await readFile(files[0]!)
    assert.ok(wav.includes(Buffer.from('IART')))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
