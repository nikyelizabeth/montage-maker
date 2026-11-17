import type { Arrangement, Sequence } from '../montage/model'
import { MAIN_SEQUENCE_ID } from '../montage/model'

/**
 * Multiple independent sequences (4846). The project's `arrangement` is the primary sequence
 * (`MAIN_SEQUENCE_ID`, name in `mainSequenceName`); extra ones live in `sequences`. Pure helpers over
 * plain project data (also run on immer drafts); the operations in defs.ts call these.
 */

export const MAX_SEQUENCES = 32
export const SEQUENCE_NAME_MAX = 80

interface SeqHost {
  arrangement: Arrangement
  sequences?: Sequence[]
  mainSequenceName?: string
}

export interface SequenceInfo {
  id: string
  name: string
  main: boolean
}

export function cleanSequenceName(raw: unknown): string {
  return typeof raw === 'string' ? raw.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, SEQUENCE_NAME_MAX) : ''
}

/** Every sequence, primary first. */
export function listSequences(p: SeqHost): SequenceInfo[] {
  return [{ id: MAIN_SEQUENCE_ID, name: p.mainSequenceName || 'Sequence 1', main: true }, ...(p.sequences ?? []).map((s) => ({ id: s.id, name: s.name, main: false }))]
}

/** The arrangement of a sequence, or undefined (unknown id, or a stored entry this build cannot read). */
export function sequenceArrangement(p: SeqHost, id: string): Arrangement | undefined {
  if (id === MAIN_SEQUENCE_ID) return p.arrangement
  const a = p.sequences?.find((s) => s.id === id)?.arrangement
  return a && Array.isArray(a.scenes) ? a : undefined
}

export function newSequenceId(p: SeqHost): string {
  const used = new Set((p.sequences ?? []).map((s) => s.id))
  let n = 2
  while (used.has(`seq${n}`)) n++
  return `seq${n}`
}

function uniqueName(p: SeqHost, base: string): string {
  const names = new Set(listSequences(p).map((s) => s.name))
  if (!names.has(base)) return base
  let n = 2
  while (names.has(`${base} ${n}`)) n++
  return `${base} ${n}`
}

/** Ids of the clips (in any sequence) that point at sequence `id` (a nested clip). */
export function sequenceReferrers(p: SeqHost, id: string): string[] {
  const out: string[] = []
  const scan = (seq: string, a: Arrangement | undefined): void => {
    for (const s of a?.scenes ?? [])
      for (const pn of s.panels ?? []) for (const c of pn.clips ?? []) if (c.sequenceRef === id) out.push(`${seq}:${c.id}`)
  }
  scan(MAIN_SEQUENCE_ID, p.arrangement)
  for (const s of p.sequences ?? []) if (s.id !== id) scan(s.id, s.arrangement)
  return out
}

const emptyArrangement = (): Arrangement => ({
  scenes: [],
  duration: 0,
  mediaDuration: 0,
  audioDuration: 0,
  unusedCount: 0,
  generatedFrom: '',
  edited: true
})

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

export function createSequence(p: SeqHost, name: string): Sequence {
  const seq: Sequence = { id: newSequenceId(p), name: uniqueName(p, cleanSequenceName(name) || 'Sequence'), arrangement: emptyArrangement() }
  p.sequences = [...(p.sequences ?? []), seq]
  return seq
}

/** Copies a sequence (every field, including unknown ones) under a new id; the copy is independent. */
export function duplicateSequence(p: SeqHost, id: string): Sequence | null {
  const a = sequenceArrangement(p, id)
  if (!a) return null
  const src = id === MAIN_SEQUENCE_ID ? undefined : p.sequences!.find((s) => s.id === id)
  const base = src ? clone(src) : ({ arrangement: clone(a) } as Sequence)
  const name = id === MAIN_SEQUENCE_ID ? p.mainSequenceName || 'Sequence 1' : src!.name
  const seq: Sequence = { ...base, id: newSequenceId(p), name: uniqueName(p, `${name} copy`) }
  p.sequences = [...(p.sequences ?? []), seq]
  return seq
}

export function renameSequence(p: SeqHost, id: string, name: string): boolean {
  const clean = cleanSequenceName(name)
  if (!clean) return false
  if (id === MAIN_SEQUENCE_ID) {
    if (clean === 'Sequence 1') delete p.mainSequenceName
    else p.mainSequenceName = clean
    return true
  }
  const s = p.sequences?.find((x) => x.id === id)
  if (!s) return false
  s.name = clean
  return true
}

/** Why a sequence cannot be removed (null: it can). Nothing is ever relinked silently. */
export function removeSequenceRefusal(p: SeqHost, id: string): string | null {
  if (id === MAIN_SEQUENCE_ID) return 'The primary sequence cannot be removed.'
  if (!p.sequences?.some((s) => s.id === id)) return 'That sequence is not in the project.'
  const refs = sequenceReferrers(p, id)
  return refs.length ? `That sequence is used by ${refs.length} clip${refs.length === 1 ? '' : 's'} in other sequences; remove or change them first.` : null
}

export function removeSequence(p: SeqHost, id: string): void {
  if (removeSequenceRefusal(p, id)) return
  const rest = p.sequences!.filter((s) => s.id !== id)
  if (rest.length) p.sequences = rest
  else delete p.sequences
}
