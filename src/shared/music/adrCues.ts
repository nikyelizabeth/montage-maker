/**
 * POST-ADR: the ADR (dialogue replacement) cue list for a music/post project (see docs/spec/audio-post-adr.md).
 *
 * A cue is a stable id + character + line text + a picture window (integer samples, the only clock; the timecode shown to the user is
 * derived with `samplesToTimecode`). Cue text lives only on the music section inside the project envelope: it is never written to the
 * plaintext take journal (`take.json`). A cue may reference the takes recorded for it (ids of `MusicTake`s, which the recorder already
 * stores) and one alignment (sync-to-original): a sample offset applied to a take's placement. The source media is never changed.
 *
 * Pure TS, no I/O, no allocation concerns for the audio thread (everything here runs on the UI/main side).
 */
export class AdrError extends Error {}

export const ADR_CAPS = { cues: 2000, character: 80, line: 2000, takesPerCue: 64 } as const
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const MAX_POS = 2 ** 53 - 1
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= MAX_POS
// C0/C1 controls (not tab/newline in the line text, which is handled separately) built from a string so the source stays ASCII.
const CONTROL = new RegExp('[\\u0000-\\u0008\\u000b-\\u001f\\u007f-\\u009f\\u2028\\u2029]')

export type AdrStatus = 'open' | 'recorded' | 'approved'
export const ADR_STATUSES: readonly AdrStatus[] = ['open', 'recorded', 'approved']

/** Sync-to-original result for one take: the take is placed `offsetSamples` later (negative: earlier). Undoable data, never a media edit. */
export interface AdrAlignment { takeId: string; offsetSamples: number; score: number }

export interface AdrCue {
  id: string
  character: string
  line: string
  /** Picture window in samples (out > in). */
  inSample: number
  outSample: number
  status?: AdrStatus
  takeIds?: string[]
  alignment?: AdrAlignment
  [unknown: string]: unknown
}

export interface AdrSection {
  cues: AdrCue[]
  [unknown: string]: unknown
}

function str(o: Record<string, unknown>, key: string, max: number, where: string, allowEmpty = false): string {
  const v = o[key]
  if (typeof v !== 'string' || (!allowEmpty && v.length === 0) || v.length > max || CONTROL.test(v)) {
    throw new AdrError(`${where}: ${key} must be text of ${allowEmpty ? 0 : 1}..${max} characters without control characters`)
  }
  return v
}

function parseAlignment(v: unknown, where: string): AdrAlignment {
  if (!isObj(v)) throw new AdrError(`${where}: alignment must be an object`)
  const { takeId, offsetSamples, score } = v
  if (typeof takeId !== 'string' || !ID_RE.test(takeId)) throw new AdrError(`${where}: alignment take id is invalid`)
  if (typeof offsetSamples !== 'number' || !Number.isSafeInteger(offsetSamples) || Math.abs(offsetSamples) > MAX_POS) throw new AdrError(`${where}: alignment offset must be a whole number of samples`)
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1) throw new AdrError(`${where}: alignment score must be 0..1`)
  return { ...v, takeId, offsetSamples, score }
}

/** Validates one cue. Unknown fields are kept (forward compatibility). Throws `AdrError` with a specific reason. */
export function parseAdrCue(value: unknown): AdrCue {
  if (!isObj(value)) throw new AdrError('cue: expected an object')
  const id = value.id
  if (typeof id !== 'string' || !ID_RE.test(id)) throw new AdrError('cue: id must be 1..64 letters, digits, - or _')
  const where = `cue ${id}`
  if (!isPos(value.inSample) || !isPos(value.outSample)) throw new AdrError(`${where}: in and out must be whole sample positions`)
  if (value.outSample <= value.inSample) throw new AdrError(`${where}: out must be after in`)
  const out: AdrCue = { ...value, id, character: str(value, 'character', ADR_CAPS.character, where), line: str(value, 'line', ADR_CAPS.line, where, true), inSample: value.inSample, outSample: value.outSample }
  if (value.status !== undefined && !(ADR_STATUSES as readonly unknown[]).includes(value.status)) throw new AdrError(`${where}: status must be open, recorded or approved`)
  if (value.takeIds !== undefined) {
    const t = value.takeIds
    if (!Array.isArray(t) || t.length > ADR_CAPS.takesPerCue || t.some((x) => typeof x !== 'string' || !ID_RE.test(x)) || new Set(t).size !== t.length) {
      throw new AdrError(`${where}: takeIds must be up to ${ADR_CAPS.takesPerCue} distinct take ids`)
    }
  }
  if (value.alignment !== undefined) {
    out.alignment = parseAlignment(value.alignment, where)
    if (!(out.takeIds ?? []).includes(out.alignment.takeId)) throw new AdrError(`${where}: alignment names a take the cue does not hold`)
  }
  return out
}

/** Validates untrusted ADR data (project file, IPC). Throws `AdrError`. */
export function parseAdr(value: unknown): AdrSection {
  if (!isObj(value)) throw new AdrError('ADR: expected an object')
  const { cues } = value
  if (cues !== undefined && (!Array.isArray(cues) || cues.length > ADR_CAPS.cues)) throw new AdrError(`ADR: cues must be a list of at most ${ADR_CAPS.cues}`)
  const list = ((cues ?? []) as unknown[]).map(parseAdrCue)
  const seen = new Set<string>()
  for (const c of list) {
    if (seen.has(c.id)) throw new AdrError(`ADR: cue id ${c.id} is used twice`)
    seen.add(c.id)
  }
  return { ...value, cues: list }
}

/** True when nothing is worth saving: the project then omits the key, so older projects resave byte-stable. */
export function isEmptyAdr(s: AdrSection | undefined): boolean {
  return !s || s.cues.length === 0
}

// ---------- edits (each returns a new section; the input is never changed) ----------

export function addCue(s: AdrSection | undefined, cue: unknown): AdrSection {
  const base = s ?? { cues: [] }
  return parseAdr({ ...base, cues: [...base.cues, cue] })
}

export function updateCue(s: AdrSection | undefined, id: string, patch: Partial<Pick<AdrCue, 'character' | 'line' | 'inSample' | 'outSample' | 'status'>>): AdrSection {
  const base = s ?? { cues: [] }
  if (!base.cues.some((c) => c.id === id)) throw new AdrError('no such cue')
  return parseAdr({ ...base, cues: base.cues.map((c) => (c.id === id ? { ...c, ...patch } : c)) })
}

export function removeCue(s: AdrSection | undefined, id: string): AdrSection {
  const base = s ?? { cues: [] }
  if (!base.cues.some((c) => c.id === id)) throw new AdrError('no such cue')
  return { ...base, cues: base.cues.filter((c) => c.id !== id) }
}

/** Binds a recorded take to a cue (status becomes `recorded` unless already approved). Takes are never reattached to another cue silently. */
export function attachTake(s: AdrSection | undefined, cueId: string, takeId: string): AdrSection {
  const base = s ?? { cues: [] }
  const owner = base.cues.find((c) => (c.takeIds ?? []).includes(takeId))
  if (owner && owner.id !== cueId) throw new AdrError(`take ${takeId} already belongs to cue ${owner.id}`)
  return parseAdr({
    ...base,
    cues: base.cues.map((c) => (c.id !== cueId || (c.takeIds ?? []).includes(takeId) ? c : { ...c, takeIds: [...(c.takeIds ?? []), takeId], status: c.status === 'approved' ? 'approved' : 'recorded' }))
  })
}

/** Stores (or with `null` clears) the sync-to-original alignment of a cue's take. */
export function setAlignment(s: AdrSection | undefined, cueId: string, alignment: AdrAlignment | null): AdrSection {
  const base = s ?? { cues: [] }
  if (!base.cues.some((c) => c.id === cueId)) throw new AdrError('no such cue')
  return parseAdr({
    ...base,
    cues: base.cues.map((c) => {
      if (c.id !== cueId) return c
      const { alignment: _old, ...rest } = c
      return alignment === null ? (rest as AdrCue) : { ...rest, alignment }
    })
  })
}

/** Cues in picture order (stable for equal ins). */
export function sortedCues(s: AdrSection | undefined): AdrCue[] {
  return [...(s?.cues ?? [])].sort((a, b) => a.inSample - b.inSample || a.outSample - b.outSample || (a.id < b.id ? -1 : 1))
}

/** The loop/punch window for a cue, with `preRollSamples` of lead-in clamped at 0. The punch is the cue itself; the loop starts earlier. */
export function cueWindow(cue: Pick<AdrCue, 'inSample' | 'outSample'>, preRollSamples = 0): { loopStart: number; punchIn: number; punchOut: number } {
  if (!Number.isSafeInteger(preRollSamples) || preRollSamples < 0) throw new AdrError('pre-roll must be a whole number of samples')
  return { loopStart: Math.max(0, cue.inSample - preRollSamples), punchIn: cue.inSample, punchOut: cue.outSample }
}

// ---------- sync-to-original ----------

export const ALIGN_BLOCK = 64

/** Block peak envelope (one value per `block` samples). */
export function envelope(samples: Float32Array, block = ALIGN_BLOCK): Float32Array {
  const n = Math.floor(samples.length / block)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let m = 0
    for (let j = i * block, e = j + block; j < e; j++) {
      const v = Math.abs(samples[j])
      if (v > m) m = v
    }
    out[i] = m
  }
  return out
}

/**
 * Finds how many samples the replacement `take` must move to line up with the `original` dialogue (both mono, same rate), searching
 * +-`maxLagSamples`. Compares peak envelopes (zero-mean normalised cross-correlation), so the result is a multiple of the block size:
 * it is a coarse sync meant for an undoable placement; fine nudging stays with the user. Returns null when either input is silent/too short.
 * Pure and read-only: neither input is changed.
 */
export function estimateAlignment(original: Float32Array, take: Float32Array, maxLagSamples: number, block = ALIGN_BLOCK): { offsetSamples: number; score: number } | null {
  if (!Number.isSafeInteger(maxLagSamples) || maxLagSamples < 0) throw new AdrError('search range must be a whole number of samples')
  const a = envelope(original, block)
  const b = envelope(take, block)
  if (a.length < 2 || b.length < 2) return null
  const maxLag = Math.min(Math.floor(maxLagSamples / block), a.length + b.length - 2)
  const mean = (x: Float32Array): number => x.reduce((s, v) => s + v, 0) / x.length
  const ma = mean(a)
  const mb = mean(b)
  let best = -Infinity
  let bestLag = 0
  let any = false
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    // take index j lines up with original index j + lag (a positive lag: the take must move later).
    let dot = 0
    let na = 0
    let nb = 0
    const from = Math.max(0, -lag)
    const to = Math.min(b.length, a.length - lag)
    if (to - from < 2) continue
    for (let j = from; j < to; j++) {
      const x = a[j + lag] - ma
      const y = b[j] - mb
      dot += x * y
      na += x * x
      nb += y * y
    }
    const denom = Math.sqrt(na * nb)
    if (denom <= 1e-12) continue
    any = true
    const r = dot / denom
    if (r > best) { best = r; bestLag = lag }
  }
  if (!any) return null
  return { offsetSamples: bestLag * block, score: Math.max(0, Math.min(1, best)) }
}
