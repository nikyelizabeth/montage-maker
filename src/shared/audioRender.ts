/**
 * Offline WAV render of the music arrangement (DAW-B8): pure parts. No Node or Electron imports.
 *  - request validation (untrusted input from the window),
 *  - the render range (whole arrangement + tail, loop range, time selection) in project samples,
 *  - the WAV header (16/24-bit PCM and 32-bit float; the channel count comes from the render, never a hard-coded 2),
 *  - output file name checks.
 * The mix itself is made by the native engine (same graph code as real time); FFmpeg is only used to decode the sources.
 *
 * Quantising (done in the service, documented in docs/DAW-AUDIO-SERVICE.md): 16/24 bit: round(x * 2^(bits-1)) clamped, optional TPDF
 * dither of +-1 LSB (two uniform draws, xorshift32 with a fixed seed); 32 bit: the engine's float samples unchanged.
 */
import type { Checked } from './audioGraph'
import type { MusicSection } from './music/model'
import { mixAncestors } from './music/model'
import { DME_LABEL, DME_ROLES, groupByDmeRole, type DmeRole } from './music/dmeRoles'
import { TempoMap } from './music/timebase'

export const RENDER_BIT_DEPTHS = [16, 24, 32] as const
export type RenderBitDepth = (typeof RENDER_BIT_DEPTHS)[number]
export type RenderDither = 'none' | 'tpdf'
/** A render never depends on a clock: this seed makes the dither stream (and so the file) identical every time. */
export const DITHER_SEED = 0x4d4d3830
/** Largest tail after the last clip (later effects such as reverb tails). 0 for now. */
export const MAX_TAIL_SECONDS = 60
/** A classic RIFF/WAVE file holds up to 4 GiB; longer renders need RF64 (later release). */
export const MAX_WAV_DATA_BYTES = 0xffffffff - 4096
/** Output channel count of the render today (stereo); the WAV writer takes it from the render's reply. */
export const RENDER_CHANNELS = 2

export type RenderRange = { kind: 'all'; tailSeconds: number } | { kind: 'loop' } | { kind: 'selection'; start: number; end: number }

/**
 * DAW-D17: the file format. WAV and AIFF are written by this app from the engine's samples (AIFF = big-endian PCM, 16/24 bit).
 * FLAC and MP3 are encoded by the bundled FFmpeg from the same samples (stdin to stdout, never a plaintext temp file).
 */
export const RENDER_CONTAINERS = ['wav', 'aiff', 'flac', 'mp3'] as const
export type RenderContainer = (typeof RENDER_CONTAINERS)[number]
export const MP3_KBPS = [128, 192, 256, 320] as const
export const DEFAULT_MP3_KBPS = 192
export const MAX_RENDER_TITLE = 120

export interface RenderRequest {
  range: RenderRange
  bitDepth: RenderBitDepth
  dither: RenderDither
  /** Default 'wav'. */
  container?: RenderContainer
  /** MP3 only; default 192. */
  kbps?: number
  /** Optional title tag (WAV INAM, AIFF NAME, FLAC/MP3 title). No project name is ever added on its own. */
  title?: string
  /** Optional further tags, only what the user typed (see `RENDER_TAG_KEYS` for where each format stores them). */
  tags?: RenderTags
  /** DAW-D17b: export stems (one file per track or group, in a folder chosen by the dialog) instead of one mix file. */
  stems?: { mode: StemMode; master?: boolean }
  /** File sample rate in Hz; absent = the project rate. Another rate is converted after the mix, before dither (R12b). */
  sampleRate?: ExportSampleRate
  /** 'mono' folds the mix to one channel (channel average); absent = the render's channels (stereo). */
  channels?: 'mono'
  /**
   * Further file formats of the same render (same range, tags, rate and channels), at most `MAX_RENDER_VARIANTS`. Each is its own
   * job in one batch with the main format (see stemVariants.ts for the file names); none may repeat the main format or each other.
   */
  variants?: RenderVariant[]
}

/** One extra file format of a render. `kbps` is MP3 only (default 192); `dither` defaults to 'none'. */
export interface RenderVariant { container: RenderContainer; bitDepth: RenderBitDepth; dither?: RenderDither; kbps?: number }
export const MAX_RENDER_VARIANTS = 3

/**
 * Metadata a mix file can carry besides its title. Where each lands:
 * - WAV: RIFF LIST/INFO (IART artist, IPRD album, ICRD year, ITRK track, IGNR genre, ICMT comment); ISRC is not written (INFO has
 *   no ISRC field; its "ISRC" id means "source").
 * - AIFF: AUTH (artist) and ANNO (comment) chunks, ASCII only; album, year, track, genre and ISRC have no AIFF chunk and are not written.
 * - FLAC: Vorbis comments (ARTIST, ALBUM, DATE, TRACKNUMBER, GENRE, ISRC, COMMENT). MP3: ID3v2.3 (TPE1, TALB, TYER, TRCK, TCON, TSRC, COMM).
 */
export const RENDER_TAG_KEYS = ['artist', 'album', 'year', 'track', 'genre', 'isrc', 'comment'] as const
export type RenderTagKey = (typeof RENDER_TAG_KEYS)[number]
export type RenderTags = Partial<Record<RenderTagKey, string>>
export const MAX_RENDER_COMMENT = 250
/** ISRC as stored: 12 characters, country (2 letters), registrant (3 letters/digits), year (2 digits), designation (5 digits). */
export const ISRC_PATTERN = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/

/** Typed form to stored form: trimmed; ISRC upper-case without hyphens or spaces. Empty fields are dropped. */
export function normalizeRenderTags(t: Partial<Record<RenderTagKey, string>>): RenderTags {
  const out: RenderTags = {}
  for (const k of RENDER_TAG_KEYS) {
    const raw = t[k]
    if (typeof raw !== 'string') continue
    const v = k === 'isrc' ? raw.replace(/[-\s]/g, '').toUpperCase() : raw.trim()
    if (v) out[k] = v
  }
  return out
}

/** Why a tag value is refused, or null. Values must already be normalized. */
export function renderTagProblem(k: RenderTagKey, v: unknown): string | null {
  if (typeof v !== 'string' || !v || /[\u0000-\u001f\u007f]/.test(v) || v !== v.trim()) return `bad ${k} tag`
  if (v.length > (k === 'comment' ? MAX_RENDER_COMMENT : MAX_RENDER_TITLE)) return `The ${k} tag is too long.`
  if (k === 'year' && !/^\d{4}$/.test(v)) return 'The year must be four digits.'
  if (k === 'track' && !/^[1-9]\d{0,2}$/.test(v)) return 'The track number must be 1 to 999.'
  if (k === 'isrc' && !ISRC_PATTERN.test(v)) return 'The ISRC must be 12 characters, like GB-ABC-26-00001.'
  return null
}

const tagsProblem = (t: unknown): string | null => {
  if (!isPlain(t)) return 'bad tags'
  for (const [k, v] of Object.entries(t)) {
    if (!(RENDER_TAG_KEYS as readonly string[]).includes(k)) return 'bad tags'
    const p = renderTagProblem(k as RenderTagKey, v)
    if (p) return p
  }
  return null
}

/** Sample rates a render can be written at. MP3 is limited to 48 kHz and below (the format has no higher rates). */
export const EXPORT_SAMPLE_RATES = [44100, 48000, 88200, 96000, 176400, 192000] as const
export type ExportSampleRate = (typeof EXPORT_SAMPLE_RATES)[number]
export const MP3_MAX_RATE = 48000

/** What the file will hold: its rate, channel count and frame count, and whether the app converts the engine's float output. */
export function renderOutput(r: Pick<RenderRequest, 'sampleRate' | 'channels'>, projectRate: number, frames: number): { rate: number; channels: number; frames: number; convert: boolean } {
  const rate = r.sampleRate ?? projectRate
  const mono = r.channels === 'mono'
  const out = rate === projectRate ? frames : Math.ceil((frames * rate) / projectRate)
  return { rate, channels: mono ? 1 : RENDER_CHANNELS, frames: out, convert: mono || rate !== projectRate }
}

/** The container of a request (older callers never set it). */
export const containerOf = (r: Pick<RenderRequest, 'container'>): RenderContainer => r.container ?? 'wav'
export const containerExtension = (c: RenderContainer): string => (c === 'aiff' ? 'aiff' : c)
export const containerLabel = (c: RenderContainer): string => ({ wav: 'WAV', aiff: 'AIFF', flac: 'FLAC', mp3: 'MP3' })[c]

const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const MAX_POS = 2 ** 40

function validateRange(r: unknown): Checked<RenderRange> {
  if (!isPlain(r)) return bad('bad render range')
  const only = (allowed: string[]): boolean => Object.keys(r).every((k) => allowed.includes(k))
  if (r['kind'] === 'all') {
    const t = r['tailSeconds'] ?? 0
    if (!only(['kind', 'tailSeconds']) || typeof t !== 'number' || !Number.isFinite(t) || t < 0 || t > MAX_TAIL_SECONDS) return bad('bad tail length')
    return { ok: true, value: { kind: 'all', tailSeconds: t } }
  }
  if (r['kind'] === 'loop') return Object.keys(r).length !== 1 ? bad('bad render range') : { ok: true, value: { kind: 'loop' } }
  if (r['kind'] === 'selection') {
    if (!only(['kind', 'start', 'end']) || !whole(r['start'], 0, MAX_POS) || !whole(r['end'], 1, MAX_POS) || r['end'] <= r['start']) return bad('bad time selection')
    return { ok: true, value: { kind: 'selection', start: r['start'], end: r['end'] } }
  }
  return bad('bad render range')
}

const stemsValid = (st: unknown): boolean =>
  isPlain(st) && Object.keys(st).every((k) => k === 'mode' || k === 'master') && (STEM_MODES as readonly unknown[]).includes(st['mode']) &&(st['master'] === undefined || typeof st['master'] === 'boolean')

/** Bit depth / dither / container / bitrate combinations; returns the refusal or undefined. */
function formatProblem(depth: unknown, dither: unknown, container: unknown, kbps: unknown): string | undefined {
  if (!RENDER_BIT_DEPTHS.includes(depth as RenderBitDepth)) return 'unsupported bit depth'
  if (dither !== 'none' && dither !== 'tpdf') return 'unsupported dither'
  if (dither === 'tpdf' && depth === 32) return 'dither does not apply to 32-bit float'
  if (!RENDER_CONTAINERS.includes(container as RenderContainer)) return 'unsupported file format'
  if (container === 'aiff' && depth === 32) return 'AIFF is written as 16 or 24-bit; choose WAV for 32-bit float.'
  if (container === 'flac' && depth === 32) return 'FLAC is written as 16 or 24-bit; choose WAV for 32-bit float.'
  if (kbps !== undefined && (container !== 'mp3' || !MP3_KBPS.includes(kbps as (typeof MP3_KBPS)[number]))) return 'unsupported MP3 bitrate'
  return undefined
}

/** Same file format = same container, bit depth (MP3 ignores it) and MP3 bitrate; dither alone does not make another file. */
export const renderFormatKey = (r: { container?: RenderContainer; bitDepth: RenderBitDepth; kbps?: number }): string => {
  const c = r.container ?? 'wav'
  return c === 'mp3' ? `mp3-${r.kbps ?? DEFAULT_MP3_KBPS}` : `${c}-${r.bitDepth}`
}

function validateVariants(raw: unknown, main: RenderRequest): Checked<RenderVariant[]> {
  if (!Array.isArray(raw) || raw.length > MAX_RENDER_VARIANTS) return bad(`Choose at most ${MAX_RENDER_VARIANTS} extra formats.`)
  const seen = new Set([renderFormatKey(main)])
  const out: RenderVariant[] = []
  for (const x of raw) {
    if (!isPlain(x) || !Object.keys(x).every((k) => ['container', 'bitDepth', 'dither', 'kbps'].includes(k))) return bad('bad extra format')
    const dither = x['dither'] ?? 'none'
    const problem = formatProblem(x['bitDepth'], dither, x['container'], x['kbps'])
    if (problem) return bad(problem)
    if (x['container'] === 'mp3' && (main.sampleRate ?? 0) > MP3_MAX_RATE) return bad('MP3 is written at 48 kHz or lower.')
    const v: RenderVariant = { container: x['container'] as RenderContainer, bitDepth: x['bitDepth'] as RenderBitDepth }
    if (dither === 'tpdf') v.dither = 'tpdf'
    if (x['kbps'] !== undefined) v.kbps = x['kbps'] as number
    const key = renderFormatKey(v)
    if (seen.has(key)) return bad('The same format is chosen twice.')
    seen.add(key)
    out.push(v)
  }
  return { ok: true, value: out }
}

export function validateRenderRequest(v: unknown): Checked<RenderRequest> {
  if (!isPlain(v) || !Object.keys(v).every((k) => ['range', 'bitDepth', 'dither', 'container', 'kbps', 'title', 'tags', 'stems', 'sampleRate', 'channels', 'variants'].includes(k))) return bad('bad render request')
  const checkedRange = validateRange(v['range'])
  if (!checkedRange.ok) return checkedRange
  const range = checkedRange.value
  const depth = v['bitDepth']
  const dither = v['dither'] ?? 'none'
  const container = v['container'] ?? 'wav'
  const kbps = v['kbps']
  const problem = formatProblem(depth, dither, container, kbps)
  if (problem) return bad(problem)
  const title = v['title']
  if (title !== undefined && (typeof title !== 'string' || title.length > MAX_RENDER_TITLE || /[\u0000-\u001f\u007f]/.test(title))) return bad('bad title')
  const tags = v['tags']
  const tp = tags === undefined ? null : tagsProblem(tags)
  if (tp) return bad(tp)
  const st = v['stems']
  if (st !== undefined && !stemsValid(st)) return bad('bad stems choice')
  const rate = v['sampleRate']
  if (rate !== undefined && !EXPORT_SAMPLE_RATES.includes(rate as ExportSampleRate)) return bad('unsupported sample rate')
  if (container === 'mp3' && typeof rate === 'number' && rate > MP3_MAX_RATE) return bad('MP3 is written at 48 kHz or lower.')
  const ch = v['channels']
  if (ch !== undefined && ch !== 'stereo' && ch !== 'mono') return bad('unsupported channels')
  const value: RenderRequest = { range, bitDepth: depth as RenderBitDepth, dither: dither as RenderDither }
  if (rate !== undefined) value.sampleRate = rate as ExportSampleRate
  if (ch === 'mono') value.channels = 'mono'
  if (st !== undefined) value.stems = { mode: (st as { mode: StemMode }).mode, ...((st as { master?: boolean }).master ? { master: true } : {}) }
  if (container !== 'wav') value.container = container as RenderContainer
  if (kbps !== undefined) value.kbps = kbps as number
  if (typeof title === 'string' && title.trim()) value.title = title.trim()
  if (tags !== undefined && Object.keys(tags as object).length) value.tags = { ...(tags as RenderTags) }
  if (v['variants'] !== undefined) {
    const vs = validateVariants(v['variants'], value)
    if (!vs.ok) return vs
    if (vs.value.length) value.variants = vs.value
  }
  return { ok: true, value }
}

/** End of the last clip (project samples); 0 for an empty arrangement. */
export function arrangementEnd(section: MusicSection): number {
  let end = 0
  for (const t of section.tracks) for (const c of t.clips ?? []) end = Math.max(end, c.start + c.length)
  // 3436e: a track plays its (first) comp instead of its clips, so a comp region past the last clip must still be rendered.
  const seen = new Set<string>()
  for (const c of section.comps ?? []) {
    if (seen.has(c.trackId)) continue
    seen.add(c.trackId)
    for (const r of c.regions) end = Math.max(end, r.end)
  }
  // MIDI clips (instrument path, DAW-D8c): a project with only MIDI still has something to render. End = last clip/note end.
  if (section.midi?.clips.length) {
    try {
      const map = new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate)
      for (const c of section.midi.clips) {
        let endTick = c.startTick + c.lengthTicks
        for (const n of c.notes) endTick = Math.max(endTick, c.startTick + n.tick + n.duration)
        end = Math.max(end, map.ticksToSamples(endTick))
      }
    } catch { /* a bad tempo map is refused later by buildInstrumentScore */ }
  }
  return end
}

/** The span to render, in project samples, or why there is nothing to render. */
export function renderSpan(section: MusicSection, range: RenderRange): Checked<{ startSample: number; lengthSamples: number }> {
  if (range.kind === 'all') {
    const end = arrangementEnd(section)
    if (end < 1) {
      if (section.midi?.clips.length) {
        // Not "no audio": the MIDI is there but its tempo map cannot be used, so say that.
        try { new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate) } catch (e) { return bad(`The tempo map cannot be used: ${(e as Error).message}`) }
      }
      return bad('There is no audio to render yet.')
    }
    return { ok: true, value: { startSample: 0, lengthSamples: end + Math.round(range.tailSeconds * section.sampleRate) } }
  }
  if (range.kind === 'loop') {
    const l = section.loop
    if (!l || !(l.end > l.start)) return bad('Set a loop range first.')
    return { ok: true, value: { startSample: l.start, lengthSamples: l.end - l.start } }
  }
  return { ok: true, value: { startSample: range.start, lengthSamples: range.end - range.start } }
}

/** Bytes of audio data for `frames` frames. */
export const wavDataBytes = (frames: number, channels: number, bitDepth: RenderBitDepth): number => frames * channels * (bitDepth / 8)

/** Why this render cannot be written as a WAV file, or null. */
export function wavSizeProblem(frames: number, channels: number, bitDepth: RenderBitDepth): string | null {
  return wavDataBytes(frames, channels, bitDepth) > MAX_WAV_DATA_BYTES ? 'That is longer than a WAV file can hold (4 GB). Render a shorter part.' : null
}

/**
 * RIFF LIST/INFO chunk holding only the tags the user typed (UTF-8, NUL-terminated, even-padded), or null when there are none.
 * Never a project name, date or software string.
 */
export function wavInfoChunk(title: string | undefined, tags: RenderTags | undefined): Uint8Array | null {
  const fields: [string, string | undefined][] = [
    ['INAM', title], ['IART', tags?.artist], ['IPRD', tags?.album], ['ICRD', tags?.year], ['ITRK', tags?.track], ['IGNR', tags?.genre], ['ICMT', tags?.comment]
  ]
  const enc = new TextEncoder()
  const parts: Uint8Array[] = []
  for (const [id, v] of fields) {
    if (!v) continue
    const text = enc.encode(v)
    const size = text.length + 1
    const sub = new Uint8Array(8 + size + (size & 1))
    for (let i = 0; i < 4; i++) sub[i] = id.charCodeAt(i)
    new DataView(sub.buffer).setUint32(4, size, true)
    sub.set(text, 8)
    parts.push(sub)
  }
  if (!parts.length) return null
  const body = parts.reduce((n, p) => n + p.length, 0)
  const out = new Uint8Array(12 + body)
  out.set([0x4c, 0x49, 0x53, 0x54], 0) // LIST
  new DataView(out.buffer).setUint32(4, 4 + body, true)
  out.set([0x49, 0x4e, 0x46, 0x4f], 8) // INFO
  let at = 12
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/**
 * RIFF/WAVE header for `frames` frames. 16/24 bit: format 1 (PCM). 32 bit: format 3 (IEEE float) with the `fact` chunk the format
 * requires. `info` (from `wavInfoChunk`) goes just before `data`; without it the file carries no text at all.
 */
export function wavHeader(channels: number, sampleRate: number, bitDepth: RenderBitDepth, frames: number, info?: Uint8Array | null): Uint8Array {
  const float = bitDepth === 32
  const data = wavDataBytes(frames, channels, bitDepth)
  const fmtLen = float ? 18 : 16
  const infoLen = info?.length ?? 0
  const head = 4 + (8 + fmtLen) + (float ? 12 : 0) + infoLen + 8
  const out = new Uint8Array(8 + head)
  const dv = new DataView(out.buffer)
  const tag = (at: number, s: string): void => {
    for (let i = 0; i < 4; i++) out[at + i] = s.charCodeAt(i)
  }
  let p = 0
  tag(p, 'RIFF')
  dv.setUint32(4, head + data, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  dv.setUint32(16, fmtLen, true)
  dv.setUint16(20, float ? 3 : 1, true)
  dv.setUint16(22, channels, true)
  dv.setUint32(24, sampleRate, true)
  const block = channels * (bitDepth / 8)
  dv.setUint32(28, sampleRate * block, true)
  dv.setUint16(32, block, true)
  dv.setUint16(34, bitDepth, true)
  p = 36
  if (float) {
    dv.setUint16(p, 0, true) // cbSize
    p += 2
    tag(p, 'fact')
    dv.setUint32(p + 4, 4, true)
    dv.setUint32(p + 8, frames, true)
    p += 12
  }
  if (info) {
    out.set(info, p)
    p += info.length
  }
  tag(p, 'data')
  dv.setUint32(p + 4, data, true)
  return out
}

/** 80-bit IEEE extended for a positive integer (AIFF sample rate). */
function extended80(n: number): Uint8Array {
  const out = new Uint8Array(10)
  const e = Math.floor(Math.log2(n))
  const dv = new DataView(out.buffer)
  dv.setUint16(0, 16383 + e)
  dv.setBigUint64(2, BigInt(n) << BigInt(63 - e))
  return out
}

/**
 * AIFF header (FORM/AIFF, COMM, optional NAME/AUTH/ANNO, SSND) for 16/24-bit big-endian PCM (DAW-D17). The sample data that follows must be
 * byte-swapped with `swapPcm`. No annotation, date or software chunks are written.
 */
export function aiffHeader(channels: number, sampleRate: number, bitDepth: 16 | 24, frames: number, title?: string, tags?: RenderTags): Uint8Array {
  const data = wavDataBytes(frames, channels, bitDepth)
  // AIFF text chunks are ASCII; anything else becomes '?'. Album, year, track, genre and ISRC have no AIFF chunk.
  const ascii = (s: string): Uint8Array => Uint8Array.from(Array.from(s, (c) => (c.charCodeAt(0) >= 32 && c.charCodeAt(0) < 127 ? c.charCodeAt(0) : 63)))
  const fields: [string, string | undefined][] = [['NAME', title], ['AUTH', tags?.artist], ['ANNO', tags?.comment]]
  const texts = fields.flatMap(([id, v]) => (v ? [{ id, b: ascii(v) }] : []))
  const textBytes = texts.reduce((n, t) => n + 8 + t.b.length + (t.b.length % 2), 0)
  const out = new Uint8Array(12 + (8 + 18) + textBytes + 16)
  const dv = new DataView(out.buffer)
  const tag = (at: number, s: string): void => {
    for (let i = 0; i < 4; i++) out[at + i] = s.charCodeAt(i)
  }
  tag(0, 'FORM')
  dv.setUint32(4, out.length - 8 + data)
  tag(8, 'AIFF')
  tag(12, 'COMM')
  dv.setUint32(16, 18)
  dv.setUint16(20, channels)
  dv.setUint32(22, frames)
  dv.setUint16(26, bitDepth)
  out.set(extended80(sampleRate), 28)
  let p = 38
  for (const t of texts) {
    tag(p, t.id)
    dv.setUint32(p + 4, t.b.length)
    out.set(t.b, p + 8)
    p += 8 + t.b.length + (t.b.length % 2)
  }
  tag(p, 'SSND')
  dv.setUint32(p + 4, data + 8)
  // offset and blockSize (both 0) follow
  return out
}

/** Little-endian PCM to big-endian (AIFF). Frame-aligned chunks only; returns a new buffer. */
export function swapPcm(buf: Uint8Array, bytesPerSample: 2 | 3): Uint8Array {
  const out = new Uint8Array(buf.length)
  for (let i = 0; i + bytesPerSample <= buf.length; i += bytesPerSample) {
    for (let k = 0; k < bytesPerSample; k++) out[i + k] = buf[i + bytesPerSample - 1 - k]!
  }
  return out
}

/**
 * Output file check (the window never supplies a path in the shipped UI, the save dialog does; this is the second line of defence):
 * an absolute local or network-share path, no device/extended-length prefix, no `..` segment, no control characters, `.wav`.
 */
export function outputFileProblem(file: unknown, container: RenderContainer = 'wav'): string | null {
  if (typeof file !== 'string' || file.length < 4 || file.length > 259 || /[\u0000-\u001f<>"|?*]/.test(file.replace(/^[a-zA-Z]:/, ''))) return 'That file name is not valid.'
  if (/^\\\\[?.]\\/.test(file) || /^\/\/[?.]\//.test(file)) return 'That location is not valid.'
  if (!/^[a-zA-Z]:[\\/]/.test(file) && !/^\\\\[^\\/?.][^\\/]*\\[^\\/]+\\/.test(file)) return 'Choose a full path to the file.'
  if (file.split(/[\\/]/).some((s) => s === '..')) return 'That location is not valid.'
  const ext = container === 'aiff' ? '(aiff?|aif)' : container
  if (!new RegExp(`\\.${ext}$`, 'i').test(file)) return `The file must end in .${container === 'aiff' ? 'aiff' : container}.`
  const base = file.split(/[\\/]/).pop() ?? ''
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || /[. ]$/.test(base.slice(0, dot))) return 'That file name is not valid.'
  return null
}

export const RENDER_FILE_FILTER = { name: 'WAV audio', extensions: ['wav'] } as const
export const DEFAULT_RENDER_NAME = 'Mix.wav'
const FILTERS: Record<RenderContainer, string> = { wav: 'WAV audio', aiff: 'AIFF audio', flac: 'FLAC audio', mp3: 'MP3 audio' }
/** Save-dialog filter and default name for a container. */
export const renderFileFilter = (c: RenderContainer): { name: string; extensions: string[] } => ({ name: FILTERS[c], extensions: c === 'aiff' ? ['aiff', 'aif'] : [c] })
export const defaultRenderName = (c: RenderContainer): string => `Mix.${containerExtension(c)}`

// ---- DAW-D17b: stems ----

/**
 * `tracks`: one stem per audible track. `groups`: a folder or group bus becomes one stem holding everything under it.
 * `dme` (R12b-dme): three stems by role, 01 Dialogue, 02 Music, 03 Effects (see `music/dmeRoles.ts`); a role with no audible
 * track has no file, and the others keep their numbers.
 */
export type StemMode = 'tracks' | 'groups' | 'dme'
export const STEM_MODES: readonly StemMode[] = ['tracks', 'groups', 'dme']
export interface StemPlanItem {
  /** Order number, 1-based; also the NN in the file name. 0 is the full mix. */
  index: number
  /** Track (or folder/group bus) name shown in the file name and the Jobs list; the role label in `dme` mode. */
  name: string
  /** `dme` mode only: the role this stem carries. */
  role?: DmeRole
  /** The source tracks soloed for this stem; empty only for the full mix. */
  trackIds: string[]
  file: string
}
export interface StemOptions { mode?: StemMode; includeMaster?: boolean }

const SOURCE_TRACK_TYPES = ['audio', 'midi', 'instrument', 'drum']
// eslint-disable-next-line no-control-regex
const WINDOWS_FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f\u007f]/g

/** A name safe as part of a Windows file name (no path characters, no trailing dot or space, not empty). */
export function sanitiseStemName(name: string, fallback = 'Track'): string {
  const s = name.replace(WINDOWS_FORBIDDEN, '_').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/[. ]+$/, '')
  return s || fallback
}

/** `<base> - <NN> <name>.<ext>`. */
export const stemFileName = (base: string, index: number, name: string, ext: string): string => `${sanitiseStemName(base, 'Mix')} - ${String(index).padStart(2, '0')} ${sanitiseStemName(name)}.${ext}`

/** The tracks that make sound in the mix: a source track (audio with clips or a comp, or a MIDI-driven track), not muted, and soloed when any track is. */
export function audibleStemTracks(section: MusicSection): string[] {
  const midiIds = new Set((section.midi?.clips ?? []).map((c) => c.trackId))
  const comped = new Set((section.comps ?? []).map((c) => c.trackId))
  const has = (t: MusicSection['tracks'][number]): boolean => (t.type === 'audio' ? (t.clips?.length ?? 0) > 0 || comped.has(t.id) : SOURCE_TRACK_TYPES.includes(t.type) && midiIds.has(t.id))
  const anySolo = section.tracks.some((t) => t.solo)
  return section.tracks.filter((t) => !t.mute && has(t) && (!anySolo || t.solo)).map((t) => t.id)
}

/** The stems of a section, with stable unique names (the NN makes each file name unique). Empty: nothing is audible. */
export function planStems(section: MusicSection, base: string, ext: string, opts: StemOptions = {}): StemPlanItem[] {
  if (opts.mode === 'dme') {
    const by = groupByDmeRole(section, audibleStemTracks(section))
    const dme: StemPlanItem[] = []
    DME_ROLES.forEach((role, i) => {
      if (by[role].length) dme.push({ index: i + 1, name: DME_LABEL[role], role, trackIds: by[role], file: stemFileName(base, i + 1, DME_LABEL[role], ext) })
    })
    if (dme.length && opts.includeMaster) dme.unshift({ index: 0, name: 'Master', trackIds: [], file: stemFileName(base, 0, 'Master', ext) })
    return dme
  }
  const byId = new Map(section.tracks.map((t) => [t.id, t]))
  const groups: { name: string; ids: string[] }[] = []
  const at = new Map<string, number>()
  for (const id of audibleStemTracks(section)) {
    const t = byId.get(id)!
    let top: string | null = null
    if (opts.mode === 'groups') {
      const chain = mixAncestors(section, id)
      top = chain.length ? chain[chain.length - 1]! : null
    }
    const key = top ?? id
    const hit = at.get(key)
    if (hit !== undefined) groups[hit]!.ids.push(id)
    else {
      at.set(key, groups.length)
      groups.push({ name: (top ? byId.get(top)?.name : undefined) ?? t.name, ids: [id] })
    }
  }
  const items: StemPlanItem[] = groups.map((g, i) => ({ index: i + 1, name: g.name, trackIds: g.ids, file: stemFileName(base, i + 1, g.name, ext) }))
  if (items.length && opts.includeMaster) items.unshift({ index: 0, name: 'Master', trackIds: [], file: stemFileName(base, 0, 'Master', ext) })
  return items
}

/** The section as one stem renders it: only the stem's tracks are soloed (sends, inserts and group buses stay in the path). */
export function stemSection(section: MusicSection, trackIds: readonly string[]): MusicSection {
  if (!trackIds.length) return section
  const on = new Set(trackIds)
  return { ...section, tracks: section.tracks.map((t) => (t.solo === on.has(t.id) ? t : { ...t, solo: on.has(t.id) })) }
}

/** A stem file name stays inside the chosen folder. */
export const stemFileProblem = (file: string): string | null => (/[\\/]/.test(file) || file.startsWith('.') ? 'That stem name is not valid.' : null)
