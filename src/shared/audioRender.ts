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

export interface RenderRequest {
  range: RenderRange
  bitDepth: RenderBitDepth
  dither: RenderDither
}

const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const MAX_POS = 2 ** 40

export function validateRenderRequest(v: unknown): Checked<RenderRequest> {
  if (!isPlain(v) || !Object.keys(v).every((k) => ['range', 'bitDepth', 'dither'].includes(k))) return bad('bad render request')
  const r = v['range']
  let range: RenderRange
  if (!isPlain(r)) return bad('bad render range')
  if (r['kind'] === 'all') {
    const t = r['tailSeconds'] ?? 0
    if (!Object.keys(r).every((k) => k === 'kind' || k === 'tailSeconds') || typeof t !== 'number' || !Number.isFinite(t) || t < 0 || t > MAX_TAIL_SECONDS) return bad('bad tail length')
    range = { kind: 'all', tailSeconds: t }
  } else if (r['kind'] === 'loop') {
    if (Object.keys(r).length !== 1) return bad('bad render range')
    range = { kind: 'loop' }
  } else if (r['kind'] === 'selection') {
    if (!Object.keys(r).every((k) => ['kind', 'start', 'end'].includes(k)) || !whole(r['start'], 0, MAX_POS) || !whole(r['end'], 1, MAX_POS) || r['end'] <= r['start']) return bad('bad time selection')
    range = { kind: 'selection', start: r['start'], end: r['end'] }
  } else return bad('bad render range')
  const depth = v['bitDepth']
  if (!RENDER_BIT_DEPTHS.includes(depth as RenderBitDepth)) return bad('unsupported bit depth')
  const dither = v['dither'] ?? 'none'
  if (dither !== 'none' && dither !== 'tpdf') return bad('unsupported dither')
  if (dither === 'tpdf' && depth === 32) return bad('dither does not apply to 32-bit float')
  return { ok: true, value: { range, bitDepth: depth as RenderBitDepth, dither } }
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
 * RIFF/WAVE header for `frames` frames. 16/24 bit: format 1 (PCM). 32 bit: format 3 (IEEE float) with the `fact` chunk the format
 * requires. No LIST/INFO chunk: the file carries no project name, date or software string.
 */
export function wavHeader(channels: number, sampleRate: number, bitDepth: RenderBitDepth, frames: number): Uint8Array {
  const float = bitDepth === 32
  const data = wavDataBytes(frames, channels, bitDepth)
  const fmtLen = float ? 18 : 16
  const head = 4 + (8 + fmtLen) + (float ? 12 : 0) + 8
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
  tag(p, 'data')
  dv.setUint32(p + 4, data, true)
  return out
}

/**
 * Output file check (the window never supplies a path in the shipped UI, the save dialog does; this is the second line of defence):
 * an absolute local or network-share path, no device/extended-length prefix, no `..` segment, no control characters, `.wav`.
 */
export function outputFileProblem(file: unknown): string | null {
  if (typeof file !== 'string' || file.length < 4 || file.length > 259 || /[\u0000-\u001f<>"|?*]/.test(file.replace(/^[a-zA-Z]:/, ''))) return 'That file name is not valid.'
  if (/^\\\\[?.]\\/.test(file) || /^\/\/[?.]\//.test(file)) return 'That location is not valid.'
  if (!/^[a-zA-Z]:[\\/]/.test(file) && !/^\\\\[^\\/?.][^\\/]*\\[^\\/]+\\/.test(file)) return 'Choose a full path to the file.'
  if (file.split(/[\\/]/).some((s) => s === '..')) return 'That location is not valid.'
  if (!/\.wav$/i.test(file)) return 'The file must end in .wav.'
  const base = file.split(/[\\/]/).pop() ?? ''
  if (base.length <= 4 || /[. ]$/.test(base.slice(0, -4))) return 'That file name is not valid.'
  return null
}

export const RENDER_FILE_FILTER = { name: 'WAV audio', extensions: ['wav'] } as const
export const DEFAULT_RENDER_NAME = 'Mix.wav'
