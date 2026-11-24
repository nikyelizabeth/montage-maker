/**
 * POST-conform: dialogue conform after a picture change (see docs/spec/audio-post-dialogue-conform.md).
 *
 * The editor describes how the picture changed as a map of inserts and deletes in OLD-picture sample positions. `planDialogueConform`
 * computes what would happen to each dialogue clip (move, trim, or "needs review") WITHOUT changing anything; `applyDialogueConform`
 * returns the new tracks, and the music command `conformDialogue` applies that as one undo step. Source media is never touched: a
 * clip only changes its timeline `start`, its `sourceStart` and its `length`.
 *
 * This is NOT CF-conform (Library offline -> online ingest, `ingest/conform.ts`, never imported here) and NOT frame-rate conform
 * (`montage/conform.ts`). No time-stretch is done: a clip is moved or shortened, never resampled, so no stretch backend is involved.
 *
 * Pure TS, no I/O, no imports (model.ts imports this file to validate the optional section field, so the clip/track shapes it needs
 * are declared structurally here instead of importing them back).
 */

/** The parts of a music clip this module reads; a real `MusicClip` fits, and any other field is kept as is. */
export interface ConformClip { id: string; start: number; length: number; sourceStart: number; stretch?: unknown; offline?: unknown }
export interface ConformTrack<C extends ConformClip = ConformClip> { id: string; type: string; clips?: C[] }

export class DialogueConformError extends Error {}

export const CONFORM_CAPS = { changes: 2000, importBytes: 262_144 } as const
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const MAX_POS = 2 ** 53 - 1
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= MAX_POS

export type PictureChangeKind = 'insert' | 'delete'
/** `at` and `length` are samples in the OLD picture timeline. */
export interface PictureChange {
  id: string
  kind: PictureChangeKind
  at: number
  length: number
  [unknown: string]: unknown
}
export interface PictureChangeMap {
  changes: PictureChange[]
  [unknown: string]: unknown
}

const endOf = (c: PictureChange): number => c.at + c.length

/** Validates untrusted data (project file, IPC, import). Unknown fields are kept. Throws `DialogueConformError` with a reason. */
export function parsePictureChangeMap(value: unknown): PictureChangeMap {
  if (!isObj(value)) throw new DialogueConformError('Picture changes: expected an object.')
  const { changes } = value
  if (!Array.isArray(changes) || changes.length > CONFORM_CAPS.changes) throw new DialogueConformError(`Picture changes: expected a list of at most ${CONFORM_CAPS.changes}.`)
  const out: PictureChange[] = []
  const ids = new Set<string>()
  for (const raw of changes as unknown[]) {
    if (!isObj(raw)) throw new DialogueConformError('Picture change: expected an object.')
    const { id, kind, at, length } = raw
    if (typeof id !== 'string' || !ID_RE.test(id) || ids.has(id)) throw new DialogueConformError('Picture change: id must be 1..64 letters, digits, - or _, and unique.')
    if (kind !== 'insert' && kind !== 'delete') throw new DialogueConformError(`Picture change ${id}: only insert and delete are supported (a replace is a delete plus an insert).`)
    if (!isPos(at) || !isPos(length) || length === 0) throw new DialogueConformError(`Picture change ${id}: position and length must be whole samples, length above 0.`)
    ids.add(id)
    out.push({ ...raw, id, kind, at, length })
  }
  const sorted = sortChanges(out)
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1]
    const b = sorted[i]
    // Touching at a boundary is fine (delete then insert at its end); sharing picture is ambiguous and refused.
    const clash = b.at < endOf(a) || (a.kind === 'insert' && b.kind === 'insert' && a.at === b.at) || (a.kind === 'delete' && b.kind === 'delete' && a.at === b.at)
    if (clash) throw new DialogueConformError(`Picture changes ${a.id} and ${b.id} overlap; make them separate, non-overlapping changes.`)
  }
  return { ...value, changes: sorted }
}

/** Inserts have no old-picture extent, so they sort by position only (deletes first at a shared point: the delete ends before an insert there). */
function sortChanges(list: readonly PictureChange[]): PictureChange[] {
  return [...list].sort((a, b) => (a.at !== b.at ? a.at - b.at : a.kind === b.kind ? 0 : a.kind === 'delete' ? -1 : 1))
}

export const isEmptyPictureChangeMap = (m: PictureChangeMap): boolean => m.changes.length === 0 && Object.keys(m).length <= 1

/**
 * Text import. Only this tool's own JSON (`{"changes":[...]}`) is supported. EDL / XML / AAF / OTIO and anything else is refused with a
 * clear message: those formats (hostile or exotic edit lists) are deferred to 1.8.9b (docs 90-DEFERRED); nothing is guessed.
 */
export function importPictureChangeMap(text: string): PictureChangeMap {
  if (typeof text !== 'string' || text.length > CONFORM_CAPS.importBytes) throw new DialogueConformError('That picture map is too large to import.')
  const t = text.trim()
  if (!t.startsWith('{')) throw new DialogueConformError('Unsupported picture-map format. Only a Montage Mirage picture-change list (JSON) can be imported in this version; EDL, XML and AAF files are not supported yet.')
  let parsed: unknown
  try { parsed = JSON.parse(t) } catch { throw new DialogueConformError('Unsupported picture-map format: the file is not valid JSON.') }
  return parsePictureChangeMap(parsed)
}

/** New end of the picture for a position: where an OLD sample lands. `side` decides what an insert exactly at the sample does. */
export function mapSample(map: PictureChangeMap, sample: number, side: 'start' | 'end'): number {
  let shift = 0
  for (const c of map.changes) {
    if (c.kind === 'insert') {
      if (side === 'start' ? c.at <= sample : c.at < sample) shift += c.length
    } else if (endOf(c) <= sample) shift -= c.length
    else if (c.at < sample) shift -= sample - c.at // inside a delete: collapses to its start
  }
  return sample + shift
}

export type ConformMoveKind = 'move' | 'trim'
export interface ConformMove {
  trackId: string
  clipId: string
  kind: ConformMoveKind
  fromStart: number
  toStart: number
  fromSourceStart: number
  toSourceStart: number
  fromLength: number
  toLength: number
}
export type ConformReviewReason = 'split-needed' | 'removed' | 'processed-clip'
export interface ConformReview { trackId: string; clipId: string; reason: ConformReviewReason }
export interface ConformPlan {
  moves: ConformMove[]
  /** Clips the plan will NOT change: they need a person (a change falls inside them, they sit wholly in deleted picture, or they are processed). */
  review: ConformReview[]
  unchanged: number
}

const REVIEW_TEXT: Record<ConformReviewReason, string> = {
  'split-needed': 'A picture change falls inside this clip; split the clip there first.',
  removed: 'This clip lies wholly in deleted picture; it is left in place for you to decide.',
  'processed-clip': 'This clip has a stretch or offline process, so it is not trimmed automatically.'
}
export const conformReviewText = (r: ConformReviewReason): string => REVIEW_TEXT[r]

/** Plan only: returns what would change; the input is never modified. `trackIds` limits the tracks (default none: the caller picks the dialogue tracks). */
export function planDialogueConform(tracks: readonly ConformTrack[], map: PictureChangeMap, trackIds: readonly string[]): ConformPlan {
  const plan: ConformPlan = { moves: [], review: [], unchanged: 0 }
  const scope = new Set(trackIds)
  const deletes = map.changes.filter((c) => c.kind === 'delete')
  const inserts = map.changes.filter((c) => c.kind === 'insert')
  for (const track of tracks) {
    if (!scope.has(track.id) || track.type !== 'audio') continue
    for (const clip of track.clips ?? []) {
      const ref = { trackId: track.id, clipId: clip.id }
      let a = clip.start
      let b = clip.start + clip.length
      let reason: ConformReviewReason | null = null
      for (const d of deletes) {
        if (d.at >= b || endOf(d) <= a) continue
        if (d.at <= a) a = Math.min(endOf(d), b)
        else if (endOf(d) >= b) b = d.at
        else { reason = 'split-needed'; break }
      }
      if (!reason && a >= b) reason = 'removed'
      if (!reason && inserts.some((i) => i.at > a && i.at < b)) reason = 'split-needed'
      if (!reason && (a !== clip.start || b !== clip.start + clip.length) && (clip.stretch !== undefined || clip.offline !== undefined)) reason = 'processed-clip'
      if (reason) { plan.review.push({ ...ref, reason }); continue }
      const toStart = mapSample(map, a, 'start')
      const toLength = b - a
      const toSourceStart = clip.sourceStart + (a - clip.start)
      if (toStart === clip.start && toLength === clip.length && toSourceStart === clip.sourceStart) { plan.unchanged++; continue }
      plan.moves.push({
        ...ref,
        kind: toLength !== clip.length ? 'trim' : 'move',
        fromStart: clip.start, toStart,
        fromSourceStart: clip.sourceStart, toSourceStart,
        fromLength: clip.length, toLength
      })
    }
  }
  return plan
}

/** Applies planned moves to a track list (new objects; the input is not mutated). Throws if a move names a clip that is not there or no longer matches. */
export function applyDialogueConform<T extends ConformTrack>(tracks: readonly T[], moves: readonly ConformMove[]): T[] {
  const byClip = new Map<string, ConformMove>()
  for (const m of moves) {
    if (!isPos(m.toStart) || !isPos(m.toSourceStart) || !isPos(m.toLength) || m.toLength === 0) throw new DialogueConformError(`Clip ${m.clipId}: the planned position is not valid.`)
    byClip.set(`${m.trackId}/${m.clipId}`, m)
  }
  const seen = new Set<string>()
  const next = tracks.map((t) => {
    if (!t.clips?.some((c) => byClip.has(`${t.id}/${c.id}`))) return t
    const clips = t.clips.map((c) => {
      const m = byClip.get(`${t.id}/${c.id}`)
      if (!m) return c
      if (c.start !== m.fromStart || c.sourceStart !== m.fromSourceStart || c.length !== m.fromLength) throw new DialogueConformError(`Clip ${c.id} changed since the preview; preview again.`)
      if (m.toSourceStart + m.toLength > m.fromSourceStart + m.fromLength) throw new DialogueConformError(`Clip ${c.id}: the plan would read past the end of its source.`)
      seen.add(`${t.id}/${c.id}`)
      return { ...c, start: m.toStart, sourceStart: m.toSourceStart, length: m.toLength }
    })
    return { ...t, clips }
  })
  for (const k of byClip.keys()) if (!seen.has(k)) throw new DialogueConformError('A clip in the plan is no longer there; preview again.')
  return next
}
