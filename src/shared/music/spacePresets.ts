/**
 * Acoustic Space Designer, space presets (FEATURE-acoustic-space-designer cp2). Pure and Electron-free.
 *
 * A space preset is a named impulse response that a convolution reverb can use. Its audio is an ordinary music source of the
 * section (`MusicSource`, so a protected project keeps it as protected project media, decrypted in memory only), rendered from
 * a measured or imported IR with the preset's edits applied. The preset keeps the edit settings and, when known, the source
 * of the unedited IR so it can be edited again without losing quality.
 *
 * Stored form: `MusicSection.spaces` (optional array). Readers that do not know it keep it (MusicSection keeps unknown
 * fields); malformed entries are kept as saved and simply not offered (never a corrupt project).
 */
import type { MusicInsert } from '../audioInserts'
import { CONV_IR_MAX_SECONDS } from './convIr'
import type { MusicCommand, MusicSection } from './model'
import type { MusicSource } from './sources'

/** Edits applied to the IR when a preset is saved. Times in milliseconds, frequencies in Hz (0 = off). */
export interface SpaceEdit {
  /** Cut from the start (after the measurement's own latency trim), ms, 0..1000. */
  trimStartMs: number
  /** Length kept after the trim, ms; 0 = everything (still capped at CONV_IR_MAX_SECONDS). */
  lengthMs: number
  /** Linear fade-in, ms, 0..1000. */
  fadeInMs: number
  /** Raised-cosine fade-out at the end, ms, 0..CONV_IR_MAX_SECONDS*1000. */
  fadeOutMs: number
  /** Scale so the loudest sample of all channels is -1 dBFS. */
  normalize: boolean
  /** Play the IR backwards (reverse reverb). */
  reverse: boolean
  /** One-pole high-pass, Hz (0 = off, else 20..2000). */
  lowCutHz: number
  /** One-pole low-pass, Hz (0 = off, else 1000..20000). */
  highCutHz: number
}

export const DEFAULT_SPACE_EDIT: SpaceEdit = { trimStartMs: 0, lengthMs: 0, fadeInMs: 0, fadeOutMs: 50, normalize: true, reverse: false, lowCutHz: 0, highCutHz: 0 }

export type SpaceOrigin = 'measured' | 'imported'

export interface SpacePreset {
  id: string
  /** Shown in pickers, 1..80 characters. */
  name: string
  /** `MusicSource.id` of the rendered IR (edits applied); this is what the convolution reverb plays. */
  source: string
  /** `MusicSource.id` of the unedited IR, when kept (re-editing starts from it). */
  original?: string
  edit: SpaceEdit
  origin: SpaceOrigin
  [unknown: string]: unknown
}

const NAME_MAX = 80
const isId = (v: unknown): v is string => typeof v === 'string' && v.length >= 1 && v.length <= 200
const inRange = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const cutOk = (v: unknown, lo: number, hi: number): boolean => v === 0 || inRange(v, lo, hi)

/** The edit when every field is valid, else null. */
export function validSpaceEdit(v: unknown): SpaceEdit | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const e = v as Record<string, unknown>
  const maxMs = CONV_IR_MAX_SECONDS * 1000
  if (!inRange(e['trimStartMs'], 0, 1000) || !inRange(e['lengthMs'], 0, maxMs) || !inRange(e['fadeInMs'], 0, 1000) || !inRange(e['fadeOutMs'], 0, maxMs)) return null
  if (typeof e['normalize'] !== 'boolean' || typeof e['reverse'] !== 'boolean') return null
  if (!cutOk(e['lowCutHz'], 20, 2000) || !cutOk(e['highCutHz'], 1000, 20000)) return null
  return { trimStartMs: e['trimStartMs'], lengthMs: e['lengthMs'], fadeInMs: e['fadeInMs'], fadeOutMs: e['fadeOutMs'], normalize: e['normalize'], reverse: e['reverse'], lowCutHz: e['lowCutHz'] as number, highCutHz: e['highCutHz'] as number }
}

/** The preset when it is well formed (usable), else null. */
export function validSpacePreset(v: unknown): SpacePreset | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const p = v as Record<string, unknown>
  if (!isId(p['id']) || !isId(p['source']) || (p['original'] !== undefined && !isId(p['original']))) return null
  if (typeof p['name'] !== 'string' || p['name'].trim().length < 1 || p['name'].length > NAME_MAX) return null
  if (p['origin'] !== 'measured' && p['origin'] !== 'imported') return null
  return validSpaceEdit(p['edit']) ? (p as SpacePreset) : null
}

/** The usable presets of a section whose IR source exists, in saved order. */
export function sectionSpaces(section: Pick<MusicSection, 'sources'> & { spaces?: unknown }): SpacePreset[] {
  const raw = Array.isArray(section.spaces) ? section.spaces : []
  const ids = new Set((section.sources ?? []).map((s) => s.id))
  return raw.map(validSpacePreset).filter((p): p is SpacePreset => p !== null && ids.has(p.source))
}

/** A trimmed, length-limited preset name; empty input gets `fallback`. */
export function spaceName(raw: string, fallback = 'Measured space'): string {
  const n = raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX)
  return n.length > 0 ? n : fallback
}

/**
 * The section's preset list with `preset` added, or replacing the one with the same id. Malformed entries already in the
 * list stay untouched (keep data over delete).
 */
export function putSpace(spaces: unknown, preset: SpacePreset): unknown[] {
  const list = Array.isArray(spaces) ? [...spaces] : []
  const at = list.findIndex((p) => typeof p === 'object' && p !== null && (p as { id?: unknown }).id === preset.id)
  if (at >= 0) list[at] = preset
  else list.push(preset)
  return list
}

/** The list without the preset `id` (its source stays in the project: clips or other inserts may still use it). */
export const removeSpace = (spaces: unknown, id: string): unknown[] =>
  (Array.isArray(spaces) ? spaces : []).filter((p) => !(typeof p === 'object' && p !== null && (p as { id?: unknown }).id === id))

/** A convolution reverb insert set to play the preset's IR (source = file, `ir.source` = the preset's rendered source). */
export function insertWithSpace(ins: MusicInsert, preset: SpacePreset): MusicInsert {
  if (ins.type !== 'convReverb') return ins
  const params = [...ins.params]
  while (params.length < 8) params.push(0)
  params[7] = 1
  return { ...ins, params, ir: { ...(typeof ins.ir === 'object' && ins.ir !== null ? ins.ir : {}), source: preset.source } }
}

/** The preset a convolution reverb currently plays (matched by source), or null. */
export function insertSpace(ins: Pick<MusicInsert, 'type' | 'params'> & { ir?: unknown }, spaces: readonly SpacePreset[]): SpacePreset | null {
  if (ins.type !== 'convReverb' || ins.params[7] !== 1) return null
  const src = typeof ins.ir === 'object' && ins.ir !== null ? (ins.ir as { source?: unknown }).source : undefined
  return spaces.find((p) => p.source === src) ?? null
}

/** The `audio:space:save` reply value (main's SavedSpaceIr + the cleaned preset name). Durations in seconds, rate in Hz. */
export interface SavedSpaceReply { ref: string; name: string; duration: number; channels: number; sourceRate: number; presetName: string }

/** The saved IR as a project source: the existing one when the same reference is already a source (content-addressed). */
export function spaceSourceFromSave(v: SavedSpaceReply, sources: readonly MusicSource[], newId: () => string): MusicSource {
  return sources.find((s) => s.ref === v.ref) ?? { id: newId(), ref: v.ref, name: v.presetName, duration: v.duration, channels: v.channels, sampleRate: v.sourceRate }
}

/** Where "Save space" points the new preset: the convolution reverb `insertId` in the chain of `target` (track id or "@master"). */
export interface SpaceUse { target: string; chain: readonly MusicInsert[]; insertId: string }

/**
 * "Save space" as ONE command (one undo step): adds the IR source and the preset, and, with `use`, sets that convolution
 * reverb to play it. Existing (also malformed) presets are kept.
 */
export function saveSpaceCommand(section: Pick<MusicSection, 'sources'> & { spaces?: unknown }, source: MusicSource, preset: SpacePreset, use?: SpaceUse): MusicCommand {
  const commands: MusicCommand[] = [{ op: 'setSpaces', spaces: putSpace(section.spaces, preset), sources: [source], label: 'Save space' }]
  if (use && use.chain.some((i) => i.id === use.insertId && i.type === 'convReverb')) {
    const inserts = use.chain.map((i) => (i.id === use.insertId ? insertWithSpace(i, preset) : i))
    commands.push({ op: 'setInserts', target: use.target, inserts, label: 'Save space', sources: [source] })
  }
  return { op: 'batch', label: 'Save space', commands }
}

// ---- edits (offline, on the control side; never on the audio thread) ---------------------------------------------------

function onePole(x: Float32Array, rate: number, hz: number, highPass: boolean): void {
  // Bilinear-free one-pole: a = exp(-2π fc / fs). Low-pass y = (1-a) x + a y[-1]; high-pass = x - low-pass.
  const a = Math.exp((-2 * Math.PI * hz) / rate)
  let y = 0
  for (let i = 0; i < x.length; i++) {
    y = (1 - a) * x[i]! + a * y
    x[i] = highPass ? x[i]! - y : y
  }
}

/**
 * Applies `edit` to an IR (one Float32Array per channel, same length) at `rate` Hz. Order: trim, length (capped at
 * CONV_IR_MAX_SECONDS), reverse, cut filters, fades, normalise. The input is not changed.
 */
export function applySpaceEdit(channels: readonly Float32Array[], rate: number, edit: SpaceEdit): Float32Array[] {
  const len = channels[0]?.length ?? 0
  const start = Math.min(len, Math.round((edit.trimStartMs / 1000) * rate))
  const maxLen = Math.round(CONV_IR_MAX_SECONDS * rate)
  const want = edit.lengthMs > 0 ? Math.round((edit.lengthMs / 1000) * rate) : len - start
  const end = Math.min(len, start + Math.min(maxLen, want))
  const out = channels.map((c) => c.slice(start, end))
  for (const c of out) {
    if (edit.reverse) c.reverse()
    if (edit.lowCutHz > 0) onePole(c, rate, edit.lowCutHz, true)
    if (edit.highCutHz > 0) onePole(c, rate, edit.highCutHz, false)
    const n = c.length
    const fi = Math.min(n, Math.round((edit.fadeInMs / 1000) * rate))
    for (let i = 0; i < fi; i++) c[i] = c[i]! * (i / fi)
    const fo = Math.min(n, Math.round((edit.fadeOutMs / 1000) * rate))
    for (let i = 0; i < fo; i++) c[n - fo + i] = c[n - fo + i]! * (0.5 + 0.5 * Math.cos((Math.PI * (i + 1)) / fo))
  }
  if (edit.normalize) {
    let peak = 0
    for (const c of out) for (let i = 0; i < c.length; i++) peak = Math.max(peak, Math.abs(c[i]!))
    if (peak > 0) {
      const g = Math.pow(10, -1 / 20) / peak
      for (const c of out) for (let i = 0; i < c.length; i++) c[i] = c[i]! * g
    }
  }
  return out
}

/** A 32-bit float WAV (WAVE_FORMAT_IEEE_FLOAT) of the channels, interleaved. Throws on an empty or ragged input. */
export function encodeWavFloat32(channels: readonly Float32Array[], rate: number): Uint8Array {
  const ch = channels.length
  const n = channels[0]?.length ?? 0
  if (ch < 1 || ch > 8 || n < 1 || channels.some((c) => c.length !== n)) throw new Error('Nothing to save: the impulse response is empty.')
  const dataBytes = n * ch * 4
  const out = new Uint8Array(44 + dataBytes)
  const v = new DataView(out.buffer)
  const tag = (at: number, s: string): void => { for (let i = 0; i < 4; i++) out[at + i] = s.charCodeAt(i) }
  tag(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true); tag(8, 'WAVE')
  tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, ch, true)
  v.setUint32(24, rate, true); v.setUint32(28, rate * ch * 4, true); v.setUint16(32, ch * 4, true); v.setUint16(34, 32, true)
  tag(36, 'data'); v.setUint32(40, dataBytes, true)
  let at = 44
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { v.setFloat32(at, channels[c]![i]!, true); at += 4 }
  return out
}
