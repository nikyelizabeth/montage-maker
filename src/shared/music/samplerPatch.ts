/**
 * DAW-D10b cp4: sampler patch import/export (pure text <-> data, no I/O).
 *
 * Two formats: our own JSON patch (`montage-sampler-patch`, version 1) and import-only SFZ text. Both reference samples by
 * a file NAME/relative path (never a project media id or an absolute path); the caller resolves each name to a project media id
 * (importing the file through the normal, encrypted-for-protected-profiles media path) and then builds the stored sampler.
 * Nothing is silently dropped: every SFZ opcode / header we do not map is listed in `unsupported` with a count.
 */
import { MAX_SAMPLER_ZONES, validWireSampler } from '../audioProtocol'
import type { StoredSampler, StoredSamplerZone } from './instrumentSampler'

export type PatchZone = Omit<StoredSamplerZone, 'media'> & { sample: string }
export interface SamplerPatch { voices?: number; zones: PatchZone[] }
export interface PatchParse { ok: true; patch: SamplerPatch; unsupported: string[] }
export interface PatchFail { ok: false; error: string }

export const PATCH_FORMAT = 'montage-sampler-patch'

const fail = (error: string): PatchFail => ({ ok: false, error })

/** Check a patch as the audio path would (zones with a placeholder clip id). */
function patchValid(p: SamplerPatch): boolean {
  if (p.zones.some((z) => typeof z.sample !== 'string' || z.sample.length === 0 || z.sample.length > 512)) return false
  return validWireSampler({ ...(p.voices === undefined ? {} : { voices: p.voices }), zones: p.zones.map(({ sample: _s, ...r }) => ({ ...r, clip: 1 })) })
}

/** Serialize a stored sampler as a JSON patch; `nameOf` gives the sample file name for a media id (null = unknown media). */
export function exportPatch(sampler: StoredSampler, nameOf: (media: string) => string | null): { ok: true; text: string } | PatchFail {
  const zones: PatchZone[] = []
  // DAW-D13b: slice markers are sample-specific, so they are not part of a patch.
  for (const { media, slices: _slices, ...rest } of sampler.zones) {
    const sample = nameOf(media)
    if (!sample) return fail('A zone uses a sample that is no longer in the project.')
    zones.push({ sample, ...rest })
  }
  const patch: SamplerPatch = { ...(sampler.voices === undefined ? {} : { voices: sampler.voices }), zones }
  if (!patchValid(patch)) return fail('The sampler is not valid and cannot be exported.')
  return { ok: true, text: JSON.stringify({ format: PATCH_FORMAT, version: 1, ...patch }, null, 2) }
}

export function parsePatch(text: string): PatchParse | PatchFail {
  let j: unknown
  try { j = JSON.parse(text) } catch { return fail('This is not a valid sampler patch file.') }
  if (typeof j !== 'object' || j === null || Array.isArray(j)) return fail('This is not a valid sampler patch file.')
  const o = j as Record<string, unknown>
  if (o['format'] !== PATCH_FORMAT) return fail('This is not a Montage Mirage sampler patch.')
  if (o['version'] !== 1) return fail('This sampler patch was made by a newer version.')
  if (!Array.isArray(o['zones'])) return fail('The sampler patch has no zones.')
  const { format: _f, version: _v, ...rest } = o
  const patch = rest as unknown as SamplerPatch
  if (!patchValid(patch)) return fail('The sampler patch contains an invalid zone or setting.')
  return { ok: true, patch, unsupported: [] }
}

/** Resolve sample names to media ids. Returns the stored sampler, or the list of names that could not be resolved. */
export function bindPatch(patch: SamplerPatch, mediaOf: (sample: string) => string | null): { ok: true; sampler: StoredSampler } | { ok: false; missing: string[] } {
  const missing: string[] = []
  const zones: StoredSamplerZone[] = []
  for (const { sample, ...rest } of patch.zones) {
    const media = mediaOf(sample)
    if (media === null) { if (!missing.includes(sample)) missing.push(sample); continue }
    zones.push({ media, ...rest })
  }
  if (missing.length > 0) return { ok: false, missing }
  return { ok: true, sampler: { ...(patch.voices === undefined ? {} : { voices: patch.voices }), zones } }
}

// ---------------------------------------------------------------------------------------------------------------- SFZ

const NOTE_BASE: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
/** SFZ key value: a number 0..127 or a note name (c4 = 60, `c#4`, `db4`, octave -1 allowed). */
export function sfzKey(v: string): number | null {
  const t = v.trim().toLowerCase()
  if (/^\d+$/.test(t)) { const n = Number(t); return n <= 127 ? n : null }
  const m = /^([a-g])([#b]?)(-?\d)$/.exec(t)
  if (!m) return null
  const n = (Number(m[3]) + 1) * 12 + NOTE_BASE[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)
  return n >= 0 && n <= 127 ? n : null
}

type Ops = Map<string, string>
const HEADERS_INHERIT = ['global', 'master', 'group']
const IGNORED_OK = new Set(['sample', 'default_path'])

/** Split a line-comment-free SFZ body into `<header>` tokens and `opcode=value` pairs (a value runs to the next ` opcode=`). */
function tokenize(text: string): ({ header: string } | { op: string; value: string })[] {
  const src = text.replace(/\/\*[\s\S]*?\*\//g, ' ').split(/\r?\n/).map((l) => (/^\s*#(include|define)\b/.test(l) ? '' : l.replace(/\/\/.*$/, ''))).join('\n')
  const out: ({ header: string } | { op: string; value: string })[] = []
  const re = /<(\w+)>|([A-Za-z_][\w]*)=/g
  const marks: { idx: number; end: number; header?: string; op?: string }[] = []
  for (let m = re.exec(src); m; m = re.exec(src)) {
    const mark: { idx: number; end: number; header?: string; op?: string } = { idx: m.index, end: m.index + m[0].length }
    if (m[1] !== undefined) mark.header = m[1].toLowerCase()
    else if (m[2] !== undefined) mark.op = m[2].toLowerCase()
    marks.push(mark)
  }
  marks.forEach((mk, i) => {
    if (mk.header !== undefined) out.push({ header: mk.header })
    else out.push({ op: mk.op!, value: src.slice(mk.end, marks[i + 1]?.idx ?? src.length).trim() })
  })
  return out
}

/** Reads the opcodes of one SFZ region; `handled` collects every opcode that was understood. */
type SfzReader = {
  r: Ops
  num: (k: string) => number | null
  key: (k: string) => number | null
  bad: (k: string) => void
  take: (k: string) => void
}

function sfzKeysAndVelocity(d: SfzReader, z: PatchZone): void {
  const { r, num, key, bad, take } = d
  const root = key('pitch_keycenter')
  const k1 = key('key')
  const lo = key('lokey') ?? k1, hi = key('hikey') ?? k1
  for (const k of ['key', 'lokey', 'hikey', 'pitch_keycenter']) { take(k); if (r.has(k) && key(k) === null) bad(k) }
  if (lo !== null) z.lowNote = lo
  if (hi !== null) z.highNote = hi
  if (root !== null) z.rootNote = root
  else if (k1 !== null) z.rootNote = k1
  const vel = (k: string): void => {
    take(k)
    const n = num(k)
    if (n === null) { if (r.has(k)) bad(k); return }
    const c = Math.max(1, Math.min(127, Math.round(n)))
    if (k === 'lovel') z.lowVel = c; else z.highVel = c
  }
  vel('lovel'); vel('hivel')
  const seqLen = num('seq_length'), seqPos = num('seq_position')
  take('seq_length'); take('seq_position')
  if (seqPos !== null && seqLen !== null && seqLen > 1) z.rrIndex = Math.max(0, Math.round(seqPos) - 1)
  else if (seqPos !== null && (seqLen === null || seqLen <= 1) && seqPos > 1) z.rrIndex = Math.round(seqPos) - 1
}

function sfzTuneGainEnvelope(d: SfzReader, z: PatchZone): void {
  const { r, num, bad, take } = d
  const tune = (num('tune') ?? 0) + (num('cents') ?? 0) + (num('transpose') ?? 0) * 100
  for (const k of ['tune', 'cents', 'transpose']) { take(k); if (r.has(k) && num(k) === null) bad(k) }
  if (tune !== 0) z.tuneCents = Math.max(-4800, Math.min(4800, Math.round(tune)))
  take('offset')
  const off = num('offset')
  if (off !== null && off > 0) z.startOffset = Math.round(off)
  take('volume')
  const vol = num('volume')
  if (vol !== null) z.gain = Math.min(4, Math.max(0, 10 ** (vol / 20)))
  const env = (k: string, field: 'attack' | 'decay' | 'release'): void => {
    take(k); const n = num(k)
    if (n === null) { if (r.has(k)) bad(k); return }
    z[field] = Math.min(10, Math.max(0, n))
  }
  env('ampeg_attack', 'attack'); env('ampeg_decay', 'decay'); env('ampeg_release', 'release')
  take('ampeg_sustain')
  const sus = num('ampeg_sustain')
  if (sus !== null) z.sustain = Math.min(1, Math.max(0, sus / 100)); else if (r.has('ampeg_sustain')) bad('ampeg_sustain')
}

/** One SFZ region (already merged with its group/master/global opcodes) to a zone; null when it has no sample. */
function sfzZone(r: Ops, controlPath: string, note: (k: string) => void): PatchZone | null {
  const sampleRaw = r.get('sample')
  if (!sampleRaw) { note('<region> without sample'); return null }
  const z: PatchZone = { sample: (controlPath + sampleRaw).replace(/\\/g, '/') }
  const handled = new Set<string>(IGNORED_OK)
  const d: SfzReader = {
    r,
    num: (k) => { const v = r.get(k); if (v === undefined) return null; const n = Number(v); return Number.isFinite(n) ? n : null },
    key: (k) => { const v = r.get(k); return v === undefined ? null : sfzKey(v) },
    bad: (k) => note(`${k} (value not understood)`),
    take: (k) => { handled.add(k) },
  }
  sfzKeysAndVelocity(d, z)
  sfzTuneGainEnvelope(d, z)
  for (const k of r.keys()) if (!handled.has(k)) note(k)
  return z
}

/**
 * Parse SFZ text into a patch. Mapped: sample, default_path, lokey/hikey/key, lovel/hivel, pitch_keycenter, seq_length/seq_position
 * (rrIndex = position - 1), tune/transpose/cents, offset, volume (dB), ampeg_attack/decay/sustain(%)/release.
 * Anything else (including unknown headers, pan, loop_*, filters, effects, #include/#define) is reported in `unsupported`.
 */
export function parseSfz(text: string): PatchParse | PatchFail {
  const unsupported = new Map<string, number>()
  const note = (k: string): void => { unsupported.set(k, (unsupported.get(k) ?? 0) + 1) }
  const levels: Record<string, Ops> = { global: new Map(), master: new Map(), group: new Map() }
  let controlPath = ''
  let current: 'control' | 'region' | 'inherit' | 'skip' | null = null
  let region: Ops | null = null
  const regions: Ops[] = []
  const flush = (): void => { if (region) regions.push(region); region = null }
  if (/^\s*#(include|define)/m.test(text)) note('#include/#define')
  for (const t of tokenize(text)) {
    if ('header' in t) {
      flush()
      const h = t.header
      if (h === 'region') {
        current = 'region'
        const merged: Ops = new Map()
        for (const lv of HEADERS_INHERIT) for (const [k, v] of levels[lv]!) merged.set(k, v)
        region = merged
      } else if (h === 'control') current = 'control'
      else if (HEADERS_INHERIT.includes(h)) {
        current = 'inherit'
        levels[h] = new Map()
        // a new higher level clears the lower ones (global > master > group)
        for (let i = HEADERS_INHERIT.indexOf(h) + 1; i < HEADERS_INHERIT.length; i++) levels[HEADERS_INHERIT[i]!] = new Map()
        levels['_cur'] = levels[h]!
      } else { current = 'skip'; note(`<${h}>`) }
      continue
    }
    if (current === 'region' && region) { (region as Ops).set(t.op, t.value); continue }
    if (current === 'inherit') { levels['_cur']!.set(t.op, t.value); continue }
    if (current === 'control') { if (t.op === 'default_path') controlPath = t.value; else note(t.op); continue }
    if (current === 'skip') continue
    note(t.op)
  }
  flush()

  const zones: PatchZone[] = []
  for (const r of regions) {
    const z = sfzZone(r, controlPath, note)
    if (z) zones.push(z)
  }
  if (zones.length === 0) return fail('This SFZ file has no usable regions.')
  if (zones.length > MAX_SAMPLER_ZONES) return fail(`This SFZ file has ${zones.length} regions; a sampler holds at most ${MAX_SAMPLER_ZONES}.`)
  const patch: SamplerPatch = { zones }
  if (!patchValid(patch)) return fail('This SFZ file contains a region with an invalid range (check lokey/hikey and lovel/hivel).')
  const list = [...unsupported].map(([k, n]) => (n > 1 ? `${k} x${n}` : k)).sort()
  return { ok: true, patch, unsupported: list }
}
